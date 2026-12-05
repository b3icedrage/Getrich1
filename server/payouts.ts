import { adminDb } from './firebase-admin.js';
import { getWhopApiBaseUrl } from './whop.js';

type PayoutResult = { status: 'paid' | 'not_ready' | 'processing' | 'failed'; transferId?: string; reason?: string };

export async function transferBookingToSeller(bookingId: string): Promise<PayoutResult> {
  const db = adminDb();
  const bookingRef = db.collection('bookings').doc(bookingId);
  let booking: Record<string, any> | undefined;

  const claim = await db.runTransaction(async (tx) => {
    const snap = await tx.get(bookingRef);
    if (!snap.exists) throw new Error('Booking not found.');
    booking = snap.data();
    if (booking?.paymentStatus !== 'paid') throw new Error('Buyer payment is not verified.');
    if (booking?.payoutStatus === 'paid') return 'paid';
    if (booking?.payoutStatus === 'processing') {
      const updatedAt = booking.updatedAt;
      const processingStartedAt =
        updatedAt && typeof updatedAt.toDate === 'function'
          ? updatedAt.toDate().getTime()
          : updatedAt instanceof Date
            ? updatedAt.getTime()
            : Number.NaN;
      // Recover safely if a serverless invocation died after claiming the payout.
      // The Whop transfer uses a stable idempotence key, so retrying cannot pay twice.
      if (Number.isFinite(processingStartedAt) && Date.now() - processingStartedAt < 10 * 60 * 1000) {
        return 'processing';
      }
    }
    tx.update(bookingRef, { payoutStatus: 'processing', updatedAt: new Date() });
    return 'claimed';
  });

  if (claim === 'paid') return { status: 'paid' };
  if (claim === 'processing') return { status: 'processing' };

  const apiKey = process.env.WHOP_API_KEY?.trim();
  const companyId = process.env.WHOP_COMPANY_ID?.trim();
  if (!apiKey || !companyId) {
    await bookingRef.update({ payoutStatus: 'failed', updatedAt: new Date() });
    return { status: 'failed', reason: 'Whop payout credentials are not configured.' };
  }

  try {
    const providerSnap = await db.collection('providers').doc(String(booking!.providerId)).get();
    const destinationId = String(providerSnap.data()?.whopConnectedAccountId ?? '');
    if (!/^biz_[A-Za-z0-9]+$/.test(destinationId)) {
      await bookingRef.update({ payoutStatus: 'not_ready', updatedAt: new Date() });
      await db.collection('notifications').doc(bookingId + '_payout_action_required').set({
        id: bookingId + '_payout_action_required', recipientId: String(booking!.providerOwnerId), bookingId,
        type: 'payout_action_required', title: 'Finish payout setup',
        message: 'Connect and verify your Whop seller account before Getrich1 can transfer this completed job payment.',
        read: false, createdAt: new Date(),
      });
      return { status: 'not_ready', reason: 'Seller has not connected a Whop payout account.' };
    }

    const ledgerRes = await fetch(
      `${getWhopApiBaseUrl()}/ledger_accounts/${encodeURIComponent(destinationId)}`,
      { headers: { Authorization: `Bearer ${apiKey}`, 'Api-Version-Date': '2026-12-04' } }
    );
    if (!ledgerRes.ok) throw new Error('Whop could not confirm the seller payout account.');
    const ledger = await ledgerRes.json() as {
      payout_account_details?: { latest_verification?: { status?: string } | null };
    };
    const kycStatus = String(ledger.payout_account_details?.latest_verification?.status ?? '').toLowerCase();
    if (!['approved', 'verified'].includes(kycStatus)) {
      await bookingRef.update({ payoutStatus: 'not_ready', updatedAt: new Date() });
      await db.collection('notifications').doc(bookingId + '_payout_action_required').set({
        id: bookingId + '_payout_action_required', recipientId: String(booking!.providerOwnerId), bookingId,
        type: 'payout_action_required', title: 'Finish payout verification',
        message: 'Complete Whop identity verification and add a payout method to receive your earnings.',
        read: false, createdAt: new Date(),
      });
      return { status: 'not_ready', reason: 'Seller must complete Whop identity verification and add a payout method.' };
    }

    const transferRes = await fetch(`${getWhopApiBaseUrl()}/transfers`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Api-Version-Date': '2026-12-04',
      },
      body: JSON.stringify({
        amount: Number(booking!.subtotalCents) / 100,
        currency: 'usd',
        destination_id: destinationId,
        origin_id: companyId,
        idempotence_key: `getrich1-booking-${bookingId}`,
        notes: `Getrich1 booking ${bookingId.slice(0, 30)}`,
        metadata: { booking_id: bookingId, seller_user_id: String(booking!.providerOwnerId) },
      }),
    });
    const transferBody = await transferRes.json().catch(() => ({})) as { id?: string; error?: { message?: string } };
    if (!transferRes.ok || !transferBody.id) {
      throw new Error(transferBody.error?.message || 'Whop transfer was not confirmed.');
    }

    await bookingRef.update({
      payoutStatus: 'paid',
      payoutTransferId: transferBody.id,
      status: 'completed',
      updatedAt: new Date(),
    });
    await db.collection('notifications').doc(bookingId + '_payment_received').set({
      id: bookingId + '_payment_received', recipientId: String(booking!.clientId), bookingId,
      type: 'payment_received', title: 'Payment confirmed',
      message: 'Whop verified your payment and the seller has been credited.',
      read: false, createdAt: new Date(),
    });
    const notificationId = `${bookingId}_payout_sent`;
    await db.collection('notifications').doc(notificationId).set({
      id: notificationId,
      recipientId: String(booking!.providerOwnerId),
      bookingId,
      type: 'payout_sent',
      title: 'Seller payment sent',
      message: 'The buyer paid and Whop credited your connected seller account.',
      read: false,
      createdAt: new Date(),
    });
    return { status: 'paid', transferId: transferBody.id };
  } catch (error) {
    await bookingRef.update({ payoutStatus: 'failed', updatedAt: new Date() });
    console.error('Getrich1 seller transfer failed:', error);
    return { status: 'failed', reason: error instanceof Error ? error.message : 'Transfer failed.' };
  }
}
