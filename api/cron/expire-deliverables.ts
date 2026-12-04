import { adminBucket, adminDb, adminDefaultDb } from '../../server/firebase-admin.js';
import { Timestamp } from 'firebase-admin/firestore';

export default async function handler(req: any, res: any) {
  const expected = process.env.CRON_SECRET?.trim();
  const auth = String(req.headers?.authorization ?? '');
  if (!expected || auth !== `Bearer ${expected}`) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const db = adminDb();
    const expired = await db.collectionGroup('deliverables')
      .where('expiresAt', '<=', Timestamp.now())
      .limit(100)
      .get();
    const bucket = adminBucket();
    let removed = 0;
    for (const item of expired.docs) {
      const data = item.data();
      const path = typeof data.storagePath === 'string' ? data.storagePath : '';
      if (path.startsWith('bookings/')) {
        await bucket.file(path).delete({ ignoreNotFound: true }).catch((error: any) => {
          if (error?.code !== 404) throw error;
        });
      }
      const bookingRef = item.ref.parent.parent;
      await item.ref.delete();
      if (bookingRef) {
        await adminDefaultDb().collection('storageBookings').doc(bookingRef.id)
          .collection('deliverables').doc(item.id).delete().catch(() => undefined);
        const remainingMirrorFiles = await adminDefaultDb().collection('storageBookings').doc(bookingRef.id)
          .collection('deliverables').limit(1).get();
        if (remainingMirrorFiles.empty) {
          await adminDefaultDb().collection('storageBookings').doc(bookingRef.id).delete().catch(() => undefined);
        }
        const booking = await bookingRef.get();
        if (booking.exists && booking.data()?.status === 'delivered' && booking.data()?.paymentStatus !== 'paid') {
          await bookingRef.update({ status: 'confirmed', deliverablesExpireAt: null, updatedAt: Timestamp.now() });
        }
      }
      removed += 1;
    }
    return res.status(200).json({ removed });
  } catch (error) {
    console.error('Deliverable expiry cleanup failed:', error);
    return res.status(500).json({ error: 'Cleanup failed.' });
  }
}
