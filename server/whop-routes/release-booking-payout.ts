import { adminDb, verifyFirebaseRequest } from '../../server/firebase-admin.js';
import { transferBookingToSeller } from '../../server/payouts.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const bookingId = String(req.body?.bookingId ?? '');
    if (!/^bk_[A-Za-z0-9_-]{8,80}$/.test(bookingId)) return res.status(400).json({ error: 'Invalid booking ID.' });
    const db = adminDb();
    const bookingRef = db.collection('bookings').doc(bookingId);
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists) throw new Error('Booking not found.');
      const booking = snap.data()!;
      if (booking.clientId !== user.uid) throw new Error('Only the customer can approve completion.');
      if (booking.paymentStatus !== 'paid' || booking.status !== 'delivered') {
        throw new Error('Only a paid booking with delivered work can be completed.');
      }
      if (booking.disputeStatus === 'open' || booking.disputeHold === true) {
        throw new Error('This booking is on dispute hold. Contact support before release.');
      }
      tx.update(bookingRef, { status: 'completed', completedAt: new Date(), updatedAt: new Date() });
      return true;
    });
    if (!result) return res.status(409).json({ error: 'Could not complete booking.' });
    const payout = await transferBookingToSeller(bookingId);
    return res.status(200).json(payout);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Payout release failed.';
    const status = message.includes('Authentication') || message.includes('Verify your email') ? 401 : message.includes('Only the customer') ? 403 : 409;
    return res.status(status).json({ error: message });
  }
}
