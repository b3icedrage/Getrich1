import { WhopClient, WhopEnvironment } from '@whop/sdk';
import { adminDb } from './firebase-admin.js';

export type PayoutResult = {
  status: 'settled' | 'simulated' | 'not_ready' | 'processing' | 'failed_needs_review';
  transferId?: string;
  reason?: string;
};

const FEE_BY_TIER = { starter: 8, pro: 2, studio: 0 } as const;
type ProviderTier = keyof typeof FEE_BY_TIER;

function getWhopClient() {
  const token = process.env.WHOP_API_KEY?.trim();
  if (!token) throw new Error('WHOP_API_KEY is not configured.');
  return new WhopClient({
    token,
    environment: process.env.WHOP_SANDBOX === 'true' ? WhopEnvironment.Sandbox : WhopEnvironment.Production,
  });
}

/** Release only after server-side completion and dispute checks. */
export async function transferBookingToSeller(bookingId: string): Promise<PayoutResult> {
  const db = adminDb();
  const bookingRef = db.collection('bookings').doc(bookingId);
  let booking: Record<string, any> | undefined;

  const claim = await db.runTransaction(async (tx) => {
    const snap = await tx.get(bookingRef);
    if (!snap.exists) throw new Error('Booking not found.');
    const current = snap.data()!;
    booking = current;
    if (current.paymentStatus !== 'paid' && current.status !== 'paid_in_escrow') {
      throw new Error('Buyer payment is not verified.');
    }
    if (current.status !== 'completed') throw new Error('Booking must be completed before payout release.');
    if (current.disputeStatus === 'open' || current.payoutPaused === true || current.disputeHold === true) {
      return 'held';
    }
    if (current.payoutStatus === 'settled') return 'settled';
    if (current.payoutStatus === 'processing') return 'processing';
    tx.update(bookingRef, { payoutStatus: 'processing', updatedAt: new Date() });
    return 'claimed';
  });

  if (claim === 'settled') return { status: 'settled' };
  if (claim === 'processing') return { status: 'processing' };
  if (claim === 'held') return { status: 'not_ready', reason: 'Payout is paused while a dispute or hold is active.' };

  const tierRaw = String(booking!.providerTierAtBooking ?? booking!.providerPlanTier ?? 'starter');
  const tier: ProviderTier = tierRaw in FEE_BY_TIER ? tierRaw as ProviderTier : 'starter';
  const feePercent = FEE_BY_TIER[tier];
  const baseCents = Number(booking!.subtotalCents);
  if (!Number.isSafeInteger(baseCents) || baseCents < 1) {
    await bookingRef.update({ payoutStatus: 'failed_needs_review', updatedAt: new Date() });
    return { status: 'failed_needs_review', reason: 'Invalid booking subtotal.' };
  }
  const payoutCents = Math.floor(baseCents * (100 - feePercent) / 100);
  const payoutAmount = Number((payoutCents / 100).toFixed(2));

  // Dry-run is the safe default. Never mark a simulated transfer as settled.
  if (process.env.ENABLE_LIVE_PAYOUTS !== 'true') {
    console.info('[Oryveka] Simulated payout', {
      bookingId, tier, feePercent, payoutCents, idempotencyKey: `booking_transfer_${bookingId}`,
    });
    await bookingRef.update({
      payoutStatus: 'simulated',
      payoutFeePercent: feePercent,
      payoutAmountCents: payoutCents,
      updatedAt: new Date(),
    });
    return { status: 'simulated', reason: 'Live payouts are disabled; no money was transferred.' };
  }

  try {
    const userSnap = await db.collection('users').doc(String(booking!.providerOwnerId)).get();
    const providerSnap = await db.collection('providers').doc(String(booking!.providerId)).get();
    const destinationId = String(userSnap.data()?.whopSubaccountId ?? providerSnap.data()?.whopSubaccountId ?? '');
    if (!/^biz_[A-Za-z0-9]+$/.test(destinationId)) {
      await bookingRef.update({ payoutStatus: 'not_ready', updatedAt: new Date() });
      return { status: 'not_ready', reason: 'Provider has not completed Whop subaccount onboarding.' };
    }

    const platformId = (process.env.WHOP_PLATFORM_COMPANY_ID || process.env.WHOP_COMPANY_ID || '').trim();
    if (!platformId) throw new Error('WHOP_PLATFORM_COMPANY_ID is not configured.');

    const apiKey = process.env.WHOP_API_KEY!.trim();
    const ledgerResponse = await fetch(
      `${process.env.WHOP_SANDBOX === 'true' ? 'https://sandbox-api.whop.com/api/v1' : 'https://api.whop.com/api/v1'}/ledger_accounts/${encodeURIComponent(destinationId)}`,
      { headers: { Authorization: `Bearer ${apiKey}`, 'Api-Version-Date': '2026-12-04' } },
    );
    if (!ledgerResponse.ok) throw new Error('Whop could not confirm provider payout readiness.');
    const ledger = await ledgerResponse.json() as { payout_account_details?: { latest_verification?: { status?: string } | null } };
    const kycStatus = String(ledger.payout_account_details?.latest_verification?.status ?? '').toLowerCase();
    if (!['approved', 'verified'].includes(kycStatus)) {
      await bookingRef.update({ payoutStatus: 'not_ready', updatedAt: new Date() });
      return { status: 'not_ready', reason: 'Provider must complete Whop identity verification and add a payout method.' };
    }

    const transfer = await getWhopClient().transfers.create({
      type: 'balance',
      amount: payoutAmount,
      currency: 'usd',
      origin_id: platformId,
      destination_id: destinationId,
      notes: `Oryveka booking ${bookingId.slice(0, 40)}`,
      metadata: { booking_id: bookingId, provider_uid: String(booking!.providerOwnerId), provider_tier: tier },
    }, { idempotencyKey: `booking_transfer_${bookingId}` });

    const transferId = String((transfer as { id?: string }).id ?? '');
    if (!transferId) throw new Error('Whop did not return a transfer ID.');
    await bookingRef.update({
      payoutStatus: 'processing',
      payoutTransferId: transferId,
      payoutFeePercent: feePercent,
      payoutAmountCents: payoutCents,
      updatedAt: new Date(),
    });
    return { status: 'processing', transferId };
  } catch (error) {
    console.error('Oryveka payout transfer failed:', error);
    await bookingRef.update({ payoutStatus: 'failed_needs_review', updatedAt: new Date() });
    return { status: 'failed_needs_review', reason: error instanceof Error ? error.message : 'Transfer failed.' };
  }
}
