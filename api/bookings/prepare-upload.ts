import { adminDb, adminDefaultDb, verifyFirebaseRequest } from '../../server/firebase-admin.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const bookingId = typeof req.body?.bookingId === 'string' ? req.body.bookingId : '';
    if (!/^bk_[A-Za-z0-9_-]+$/.test(bookingId)) return res.status(400).json({ error: 'Invalid booking ID.' });
    const bookingSnap = await adminDb().collection('bookings').doc(bookingId).get();
    if (!bookingSnap.exists) return res.status(404).json({ error: 'Booking not found.' });
    const booking = bookingSnap.data()!;
    if (booking.providerOwnerId !== user.uid || booking.status !== 'confirmed') {
      return res.status(403).json({ error: 'Only the assigned seller can upload work to a confirmed booking.' });
    }
    await adminDefaultDb().collection('storageBookings').doc(bookingId).set({
      clientId: String(booking.clientId),
      providerOwnerId: String(booking.providerOwnerId),
      status: 'confirmed',
      paymentStatus: 'pending',
      updatedAt: new Date(),
    }, { merge: true });
    return res.status(200).json({ prepared: true });
  } catch (error) {
    console.error('Storage upload authorization failed:', error);
    return res.status(503).json({ error: error instanceof Error ? error.message : 'Could not authorize file upload.' });
  }
}
