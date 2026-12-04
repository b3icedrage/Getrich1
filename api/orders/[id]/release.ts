import { adminDb, verifyFirebaseRequest } from '../../../server/firebase-admin.js';
import { getWhopApiBaseUrl } from '../../../server/whop.js';

export default async function handler(req: any, res: any) {
  let activeOrderRef: any;
  let payoutClaimed = false;
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const buyer = await verifyFirebaseRequest(req);
    const orderId = String(req.query?.id ?? '').trim();
    if (!orderId || orderId.length > 128) return res.status(400).json({ error: 'Invalid order ID.' });

    const apiKey = process.env.WHOP_API_KEY?.trim();
    const companyId = process.env.WHOP_COMPANY_ID?.trim();
    if (!apiKey || !companyId) return res.status(503).json({ error: 'Whop payouts are not configured.' });

    const db = adminDb();
    const orderRef = db.collection('orders').doc(orderId);
    activeOrderRef = orderRef;
    const claim = await db.runTransaction(async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists) throw Object.assign(new Error('Order not found.'), { statusCode: 404 });
      const order = snap.data()!;
      if (order.buyer_id !== buyer.uid) throw Object.assign(new Error('Only the buyer can approve and release this payout.'), { statusCode: 403 });
      if (!['FUNDS_HELD', 'DELIVERED'].includes(String(order.status))) {
        if (order.status === 'COMPLETED_RELEASED') return { state: 'released', transferId: order.whop_transfer_id };
        throw Object.assign(new Error('This order is not ready for payout release.'), { statusCode: 409 });
      }
      if (order.whop_transfer_id && order.payout_status === 'SUCCEEDED') return { state: 'released', transferId: order.whop_transfer_id };
      if (order.whop_transfer_id && order.payout_status === 'PROCESSING') return { state: 'processing', transferId: order.whop_transfer_id };
      if (order.whop_transfer_id && order.payout_status === 'FAILED') throw Object.assign(new Error('Whop marked this transfer failed. Resolve or retry the existing transfer in Whop; Guildwork will not create a second payout.'), { statusCode: 409 });
      if (order.payout_status === 'PROCESSING') {
        const started = typeof order.payout_processing_at?.toMillis === 'function'
          ? order.payout_processing_at.toMillis()
          : order.payout_processing_at instanceof Date ? order.payout_processing_at.getTime() : 0;
        if (started && Date.now() - started < 120000) return { state: 'processing' };
      }
      tx.update(orderRef, { payout_status: 'PROCESSING', payout_processing_at: new Date(), updated_at: new Date() });
      return { state: 'claimed' };
    });

    payoutClaimed = claim.state === 'claimed';
    if (claim.state === 'released') return res.status(200).json({ status: 'COMPLETED_RELEASED', transferId: claim.transferId });
    if (claim.state === 'processing') return res.status(202).json({ status: 'PROCESSING', message: 'Payout release is already being processed.' });

    const orderSnap = await orderRef.get();
    const order = orderSnap.data()!;
    const providerSnap = await db.collection('providers').doc(String(order.provider_id)).get();
    if (!providerSnap.exists || providerSnap.data()?.ownerId !== order.provider_id) {
      await orderRef.update({ payout_status: 'FAILED', updated_at: new Date() });
      return res.status(409).json({ error: 'Provider payout profile could not be verified.' });
    }
    const connectedAccountId = String(providerSnap.data()?.whopConnectedAccountId ?? '');
    if (!/^biz_[A-Za-z0-9]+$/.test(connectedAccountId) || connectedAccountId !== String(order.provider_whop_subaccount_id)) {
      await orderRef.update({ payout_status: 'NOT_READY', updated_at: new Date() });
      return res.status(409).json({ error: 'Provider Whop connected account is missing or has changed.' });
    }

    const ledgerRes = await fetch(`${getWhopApiBaseUrl()}/ledger_accounts/${encodeURIComponent(connectedAccountId)}`, {
      headers: { Authorization: `Bearer ${apiKey}`, 'Api-Version-Date': '2026-12-04-1' },
    });
    if (!ledgerRes.ok) throw new Error('Whop could not verify the provider payout account.');
    const ledger = await ledgerRes.json() as { payout_account_details?: { latest_verification?: { status?: string } | null } };
    const verificationStatus = String(ledger.payout_account_details?.latest_verification?.status ?? '').toLowerCase();
    if (!['approved', 'verified'].includes(verificationStatus)) {
      await orderRef.update({ payout_status: 'NOT_READY', updated_at: new Date() });
      return res.status(409).json({ error: 'Provider must complete Whop identity and payout verification before receiving funds.' });
    }

    const payoutAmount = Number(order.provider_payout_amount);
    const totalAmount = Number(order.total_amount);
    const platformFee = Number(order.platform_fee_amount);
    if (!Number.isFinite(payoutAmount) || payoutAmount <= 0 ||
        Math.round((payoutAmount + platformFee) * 100) !== Math.round(totalAmount * 100)) {
      await orderRef.update({ payout_status: 'FAILED', updated_at: new Date() });
      return res.status(409).json({ error: 'Order payout calculation failed validation.' });
    }

    const transferRes = await fetch(`${getWhopApiBaseUrl()}/transfers`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Api-Version-Date': '2026-12-04-1',
      },
      body: JSON.stringify({
        amount: payoutAmount,
        currency: String(order.currency).toLowerCase(),
        destination_id: connectedAccountId,
        origin_id: companyId,
        type: 'balance',
        idempotence_key: `guildwork-order-release-${orderId}`,
        metadata: { order_id: orderId, buyer_id: String(order.buyer_id), provider_id: String(order.provider_id) },
        notes: `Guildwork order ${orderId.slice(0, 32)}`,
      }),
    });
    const transfer = await transferRes.json().catch(() => ({})) as { id?: string; status?: string; error?: { message?: string } };
    if (!transferRes.ok || !transfer.id) throw new Error(transfer.error?.message || 'Whop did not confirm the payout transfer.');
    if (transfer.status === 'succeeded') {
      await orderRef.update({
        whop_transfer_id: transfer.id,
        payout_status: 'SUCCEEDED',
        status: 'COMPLETED_RELEASED',
        released_at: new Date(),
        updated_at: new Date(),
      });
      return res.status(200).json({ status: 'COMPLETED_RELEASED', transferId: transfer.id, providerPayoutAmount: payoutAmount, currency: order.currency });
    }
    await orderRef.update({ whop_transfer_id: transfer.id, payout_status: transfer.status === 'failed' ? 'FAILED' : 'PROCESSING', updated_at: new Date() });
    return res.status(202).json({ status: transfer.status === 'failed' ? 'FAILED' : 'PROCESSING', transferId: transfer.id, message: 'Whop is processing the transfer. Guildwork will update the order when Whop confirms the result.' });
  } catch (error) {
    const statusCode = Number((error as any)?.statusCode) || 503;
    if (activeOrderRef && payoutClaimed) {
      await activeOrderRef.update({ payout_status: 'FAILED', updated_at: new Date() }).catch(() => undefined);
    }
    console.error('Guildwork order payout release failed:', error);
    return res.status(statusCode).json({ error: error instanceof Error ? error.message : 'Payout release failed.' });
  }
}
