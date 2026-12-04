import { adminDb, verifyFirebaseRequest } from '../../../server/firebase-admin.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const orderId = String(req.query?.id ?? '').trim();
    if (!orderId) return res.status(400).json({ error: 'Invalid order ID.' });
    const db = adminDb();
    const ref = db.collection('orders').doc(orderId);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw Object.assign(new Error('Order not found.'), { statusCode: 404 });
      const order = snap.data()!;
      if (order.provider_id !== user.uid) throw Object.assign(new Error('Only the assigned provider can start this work.'), { statusCode: 403 });
      if (order.status === 'IN_PROGRESS') return;
      if (order.status !== 'FUNDS_HELD') throw Object.assign(new Error('This order is not ready to start.'), { statusCode: 409 });
      tx.update(ref, { status: 'IN_PROGRESS', work_started_at: new Date(), updated_at: new Date() });
    });
    return res.status(200).json({ orderId, status: 'IN_PROGRESS' });
  } catch (error) {
    const statusCode = Number((error as any)?.statusCode) || 503;
    return res.status(statusCode).json({ error: error instanceof Error ? error.message : 'Unable to start order.' });
  }
}
