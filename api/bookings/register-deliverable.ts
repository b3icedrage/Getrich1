import { adminDb, adminDefaultDb, verifyFirebaseRequest } from '../../server/firebase-admin.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const bookingId = typeof req.body?.bookingId === 'string' ? req.body.bookingId : '';
    const fileId = typeof req.body?.fileId === 'string' ? req.body.fileId : '';
    if (!/^bk_[A-Za-z0-9_-]+$/.test(bookingId) || !/^file_[A-Za-z0-9_-]+$/.test(fileId)) {
      return res.status(400).json({ error: 'Invalid booking or file ID.' });
    }
    const bookingRef = adminDb().collection('bookings').doc(bookingId);
    const bookingSnap = await bookingRef.get();
    const fileSnap = await bookingRef.collection('deliverables').doc(fileId).get();
    if (!bookingSnap.exists || !fileSnap.exists) return res.status(404).json({ error: 'Booking delivery record not found.' });
    const booking = bookingSnap.data()!;
    const file = fileSnap.data()!;
    if (booking.providerOwnerId !== user.uid || booking.status !== 'confirmed') {
      return res.status(403).json({ error: 'Only the assigned seller can register files for this booking.' });
    }
    if (typeof file.storagePath !== 'string' || !file.storagePath.startsWith('bookings/' + bookingId + '/' + fileId + '/')) {
      return res.status(400).json({ error: 'File path does not match the booking.' });
    }
    await adminDefaultDb().collection('storageBookings').doc(bookingId)
      .collection('deliverables').doc(fileId).set({
        storagePath: file.storagePath,
        expiresAt: file.expiresAt,
      });
    return res.status(200).json({ registered: true });
  } catch (error) {
    console.error('Storage deliverable registration failed:', error);
    return res.status(503).json({ error: error instanceof Error ? error.message : 'Could not register delivery file.' });
  }
}
