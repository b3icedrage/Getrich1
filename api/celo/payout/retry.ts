import { isAddress, type Address } from 'viem';
import { adminMarketplaceDb, FirebaseRequestAuthError, verifyFirebaseRequest } from '../../server/firebase-admin.js';
import { sendSellerPayout, type CeloTokenSymbol } from '../../server/celo.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const bookingId = typeof req.body?.bookingId === 'string' ? req.body.bookingId.trim() : '';
    if (!/^bk_[A-Za-z0-9_-]+$/.test(bookingId)) return res.status(400).json({ error: 'Invalid booking ID.' });

    if (process.env.CELO_AUTO_PAYOUT_ENABLED?.trim().toLowerCase() !== 'true') {
      return res.status(403).json({ error: 'Celo payouts are currently paused by the marketplace.' });
    }

    const db = adminMarketplaceDb();
    const bookingRef = db.collection('bookings').doc(bookingId);
    const bookingSnap = await bookingRef.get();
    if (!bookingSnap.exists) return res.status(404).json({ error: 'Booking not found.' });
    const booking = bookingSnap.data()!;
    if (booking.providerOwnerId !== user.uid) return res.status(403).json({ error: 'Only the seller can retry this payout.' });
    if (booking.paymentStatus !== 'paid' || booking.paymentProvider !== 'celo') {
      return res.status(409).json({ error: 'This booking has no verified Celo payment.' });
    }
    if (booking.payoutStatus === 'paid') return res.status(200).json({ status: 'paid', txHash: booking.celoPayoutTxHash });

    const walletSnap = await db.collection('celoWallets').doc(user.uid).get();
    const address = walletSnap.data()?.address;
    if (!walletSnap.exists || walletSnap.data()?.verified !== true || !isAddress(String(address ?? ''))) {
      return res.status(409).json({ error: 'Link and verify your Celo wallet before requesting a payout.' });
    }
    const symbol = booking.celoPaymentSymbol as CeloTokenSymbol;
    if (!['USDC', 'USDT', 'cUSD'].includes(symbol)) return res.status(409).json({ error: 'Unsupported payout token.' });

    const amountCents = Number(booking.subtotalCents) - Number(booking.platformFeeCents ?? 0);
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) return res.status(409).json({ error: 'Invalid seller earnings amount.' });
    const payout = await sendSellerPayout({ bookingId, recipient: address as Address, symbol, amountCents });
    await bookingRef.update({
      payoutStatus: payout.status === 'confirmed' ? 'paid' : payout.status === 'manual_review' ? 'manual_review' : 'processing',
      ...(payout.txHash ? { celoPayoutTxHash: payout.txHash } : {}),
      ...(payout.status === 'confirmed' ? { status: 'completed', payoutSettledAt: new Date() } : {}),
      updatedAt: new Date(),
    });
    return res.status(200).json({ status: payout.status, txHash: payout.txHash ?? null });
  } catch (error) {
    if (error instanceof FirebaseRequestAuthError) return res.status(error.statusCode).json({ error: error.message });
    console.error('Celo payout retry failed:', error);
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Payout retry failed.' });
  }
}
