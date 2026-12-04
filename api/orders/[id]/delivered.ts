import { FieldValue } from 'firebase-admin/firestore';
import { adminDb, verifyFirebaseRequest } from '../../../server/firebase-admin.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  try {
    const provider = await verifyFirebaseRequest(req);
    const orderId = String(req.query?.id ?? '').trim();
    if (!orderId) return res.status(400).json({ error: 'Order ID is required.' });
    const db = adminDb();
    const ref = db.collection('orders').doc(orderId);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error('ORDER_NOT_FOUND');
      const order = snap.data()!;
      if (order.provider_id !== provider.uid) throw new Error('FORBIDDEN');
      if (!['FUNDS_HELD', 'IN_PROGRESS'].includes(String(order.status))) throw new Error('ORDER_NOT_ACTIVE');
      tx.update(ref, { status: 'DELIVERED', deliveredAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    });
    return res.status(200).json({ delivered: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to mark delivered.';
    const status = message === 'ORDER_NOT_FOUND' ? 404 : message === 'FORBIDDEN' ? 403 : message === 'ORDER_NOT_ACTIVE' ? 409 : /Authentication required|Verify your email/i.test(message) ? 401 : 500;
    return res.status(status).json({ error: message });
  }
}
