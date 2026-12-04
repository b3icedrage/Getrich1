import { adminDb, verifyFirebaseRequest } from '../../../server/firebase-admin.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const orderId = String(req.query?.id ?? '').trim();
    if (!orderId) return res.status(400).json({ error: 'Invalid order ID.' });
    const db = adminDb();
    const ref = db.collection('orders').doc(orderId);
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw Object.assign(new Error('Order not found.'), { statusCode: 404 });
      const order = snap.data()!;
      if (order.provider_id !== user.uid) throw Object.assign(new Error('Only the assigned provider can mark this service delivered.'), { statusCode: 403 });
      if (!['FUNDS_HELD', 'IN_PROGRESS'].includes(String(order.status))) {
        if (order.status === 'DELIVERED') return order;
        throw Object.assign(new Error('This order cannot be marked delivered in its current state.'), { statusCode: 409 });
      }
      tx.update(ref, { status: 'DELIVERED', delivered_at: new Date(), updated_at: new Date() });
      return order;
    });
    const notificationRef = db.collection('notifications').doc(`${orderId}_delivered`);
    await notificationRef.set({
      id: notificationRef.id,
      recipientId: String(result.buyer_id),
      orderId,
      type: 'order_delivered',
      title: 'Service marked delivered',
      message: 'Your provider marked the service delivered. Review the work and approve the payout when you are satisfied.',
      read: false,
      createdAt: new Date(),
    }, { merge: true });
    return res.status(200).json({ orderId, status: 'DELIVERED' });
  } catch (error) {
    const statusCode = Number((error as any)?.statusCode) || 503;
    return res.status(statusCode).json({ error: error instanceof Error ? error.message : 'Unable to mark order delivered.' });
  }
}
