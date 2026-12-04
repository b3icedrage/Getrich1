import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../../server/firebase-admin.js';
import { verifyWhopWebhookSignature } from '../../server/whop.js';

export const config = { api: { bodyParser: false } };

async function readRawBody(req: any): Promise<string> {
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (typeof req.body === 'string') return req.body;
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  const rawBody = await readRawBody(req);
  const webhookId = String(req.headers['webhook-id'] ?? '');
  const verification = verifyWhopWebhookSignature(rawBody, {
    webhookId,
    webhookTimestamp: String(req.headers['webhook-timestamp'] ?? ''),
    webhookSignature: String(req.headers['webhook-signature'] ?? ''),
  }, process.env.WHOP_WEBHOOK_SECRET?.trim() ?? '');
  if (!verification.valid) return res.status(401).json({ error: verification.reason ?? 'Invalid Whop signature.' });

  let event: any;
  try { event = JSON.parse(rawBody); } catch { return res.status(400).json({ error: 'Malformed webhook JSON.' }); }
  if (event.type !== 'payment.succeeded') return res.status(200).json({ received: true, ignored: true });

  const payment = event.data ?? {};
  const metadata = payment.metadata ?? payment.checkout_configuration?.metadata ?? payment.checkout?.metadata ?? {};
  const orderId = typeof metadata.order_id === 'string' ? metadata.order_id : '';
  const paymentId = typeof payment.id === 'string' ? payment.id : '';
  if (!orderId || !paymentId) return res.status(400).json({ error: 'Webhook is missing order_id or payment ID.' });

  try {
    const db = adminDb();
    await db.runTransaction(async (tx) => {
      const eventRef = db.collection('whopWebhookEvents').doc(webhookId);
      const orderRef = db.collection('orders').doc(orderId);
      const privateDetailsRef = orderRef.collection('private').doc('booking_details');
      const [eventSnap, orderSnap, privateDetailsSnap] = await Promise.all([tx.get(eventRef), tx.get(orderRef), tx.get(privateDetailsRef)]);
      if (eventSnap.exists) return;
      if (!orderSnap.exists) throw new Error('Order referenced by Whop payment was not found.');
      const order = orderSnap.data()!;
      if (order.whop_payment_id && order.whop_payment_id !== paymentId) throw new Error('Order already has a different Whop payment ID.');
      if (order.status !== 'PENDING_PAYMENT' && order.status !== 'FUNDS_HELD') throw new Error('Order is not awaiting payment.');
      if (!privateDetailsSnap.exists) throw new Error('Private booking details are missing.');
      if (typeof payment.amount === 'number' && Math.round(payment.amount * 100) !== Number(order.total_amount)) throw new Error('Whop payment amount does not match order total.');
      tx.set(eventRef, { id: webhookId, type: event.type, orderId, paymentId, receivedAt: FieldValue.serverTimestamp() });
      tx.update(orderRef, {
        whop_payment_id: paymentId,
        status: 'FUNDS_HELD',
        privateDetailsUnlocked: true,
        booking_details: { ...order.booking_details, ...privateDetailsSnap.data() },
        paymentConfirmedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    });
    return res.status(200).json({ received: true });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Webhook processing failed.' });
  }
}
