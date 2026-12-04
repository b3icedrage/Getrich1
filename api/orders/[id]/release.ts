import { FieldValue } from 'firebase-admin/firestore';
import { adminDb, verifyFirebaseRequest } from '../../../server/firebase-admin.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  try {
    const buyer = await verifyFirebaseRequest(req);
    const orderId = String(req.query?.id ?? '').trim();
    if (!orderId) return res.status(400).json({ error: 'Order ID is required.' });
    if (process.env.WHOP_ENABLE_PROVIDER_TRANSFERS !== 'true') return res.status(503).json({ error: 'Provider transfers are disabled until Whop subaccount transfer access is enabled and tested.' });
    const db = adminDb();
    const orderRef = db.collection('orders').doc(orderId);
    let orderData: any;
    let providerData: any;
    await db.runTransaction(async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) throw new Error('ORDER_NOT_FOUND');
      const order = orderSnap.data()!;
      if (order.buyer_id !== buyer.uid) throw new Error('FORBIDDEN');
      if (!['FUNDS_HELD', 'DELIVERED'].includes(String(order.status))) throw new Error('ORDER_NOT_RELEASABLE');
      if (order.whop_transfer_id) { orderData = { ...order, whop_transfer_id: order.whop_transfer_id }; return; }
      if (order.payoutState === 'PROCESSING') {
        const startedAt = order.payoutProcessingAt?.toDate?.()?.getTime?.() ?? 0;
        if (startedAt && Date.now() - startedAt < 120_000) throw new Error('PAYOUT_PROCESSING');
      }
      const providerRef = db.collection('providers').doc(String(order.provider_profile_id ?? order.provider_id));
      const providerSnap = await tx.get(providerRef);
      if (!providerSnap.exists) throw new Error('PROVIDER_NOT_FOUND');
      providerData = providerSnap.data();
      if (providerData.whopPayoutReady !== true || typeof providerData.whopConnectedAccountId !== 'string' || !providerData.whopConnectedAccountId.startsWith('biz_')) throw new Error('PROVIDER_PAYOUT_NOT_READY');
      const expectedPayout = Number(order.total_amount) - Number(order.platform_fee_amount);
      if (!Number.isSafeInteger(expectedPayout) || expectedPayout <= 0 || expectedPayout !== Number(order.provider_payout_amount)) throw new Error('INVALID_PAYOUT_AMOUNT');
      tx.update(orderRef, { payoutState: 'PROCESSING', payoutProcessingAt: FieldValue.serverTimestamp(), payoutIdempotenceKey: `guildwork-order-${orderId}`, updatedAt: FieldValue.serverTimestamp() });
      orderData = order;
    });

    if (orderData?.whop_transfer_id) return res.status(200).json({ released: true, transferId: orderData.whop_transfer_id, alreadyReleased: true });
    if (!orderData || !providerData) return res.status(409).json({ error: 'Payout could not be initialized.' });
    const apiKey = process.env.WHOP_API_KEY?.trim();
    const companyId = process.env.WHOP_COMPANY_ID?.trim();
    if (!apiKey || !companyId) throw new Error('Whop API credentials are not configured.');

    const payoutCents = Number(orderData.total_amount) - Number(orderData.platform_fee_amount);
    const response = await fetch(`${process.env.WHOP_SANDBOX === 'true' ? 'https://sandbox-api.whop.com/api/v1' : 'https://api.whop.com/api/v1'}/transfers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Api-Version-Date': '2026-12-04' },
      body: JSON.stringify({
        amount: Number((payoutCents / 100).toFixed(2)),
        currency: String(orderData.currency ?? 'usd').toLowerCase(),
        origin_id: companyId,
        destination_id: providerData.whopConnectedAccountId,
        idempotence_key: `guildwork-order-${orderId}`,
        notes: `Guildwork order ${orderId.slice(0, 35)}`,
        metadata: { order_id: orderId, buyer_id: buyer.uid, provider_id: String(orderData.provider_id) },
      }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      await orderRef.update({ payoutState: 'FAILED', payoutError: detail.slice(0, 300), updatedAt: FieldValue.serverTimestamp() });
      return res.status(502).json({ error: `Whop transfer failed (${response.status}).`, detail: detail.slice(0, 180) });
    }
    const transfer = await response.json() as { id?: string };
    if (!transfer.id) throw new Error('Whop transfer response did not include an ID.');
    await orderRef.update({ whop_transfer_id: transfer.id, provider_payout_amount: payoutCents, status: 'COMPLETED_RELEASED', payoutState: 'PAID', releasedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    return res.status(200).json({ released: true, transferId: transfer.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to release payout.';
    const statuses: Record<string, number> = { ORDER_NOT_FOUND: 404, FORBIDDEN: 403, ORDER_NOT_RELEASABLE: 409, PAYOUT_PROCESSING: 409, PROVIDER_NOT_FOUND: 409, PROVIDER_PAYOUT_NOT_READY: 409, INVALID_PAYOUT_AMOUNT: 409 };
    return res.status(statuses[message] ?? (/Authentication required|Verify your email/i.test(message) ? 401 : 500)).json({ error: message });
  }
}
