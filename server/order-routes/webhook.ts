import { adminDb } from '../../server/firebase-admin.js';
import { getWhopApiBaseUrl, verifyWhopWebhookSignature } from '../../server/whop.js';

export const config = { api: { bodyParser: false } };

async function readRawBody(req: any): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const secret = process.env.WHOP_WEBHOOK_SECRET?.trim();
  const apiKey = process.env.WHOP_API_KEY?.trim();
  const companyId = process.env.WHOP_COMPANY_ID?.trim();
  if (!secret || !apiKey || !companyId) return res.status(503).json({ error: 'Whop webhook configuration is incomplete.' });

  try {
    const rawBody = await readRawBody(req);
    const signature = verifyWhopWebhookSignature(rawBody, {
      webhookId: String(req.headers['webhook-id'] ?? ''),
      webhookTimestamp: String(req.headers['webhook-timestamp'] ?? ''),
      webhookSignature: String(req.headers['webhook-signature'] ?? ''),
    }, secret);
    if (!signature.valid) return res.status(401).json({ error: 'Invalid Whop webhook signature.' });

    const event = JSON.parse(rawBody) as { id?: string; type?: string; data?: { id?: string } };
    if (event.type !== 'payment.succeeded' || !event.data?.id) {
      return res.status(200).json({ received: true, ignored: true });
    }

    const paymentRes = await fetch(`${getWhopApiBaseUrl()}/payments/${encodeURIComponent(event.data.id)}`, {
      headers: { Authorization: `Bearer ${apiKey}`, 'Api-Version-Date': '2026-12-04' },
    });
    if (!paymentRes.ok) return res.status(502).json({ error: 'Could not retrieve payment from Whop.' });
    const payment = await paymentRes.json() as {
      id?: string;
      account_id?: string;
      checkout_configuration_id?: string | null;
      status?: string;
      substatus?: string;
      currency?: string;
      amount_charged?: { amount?: string | number; currency?: string };
      refunded_amount?: { amount?: string | number } | null;
      auto_refunded?: boolean;
      metadata?: Record<string, unknown> | null;
    };
    if (payment.account_id !== companyId || payment.status !== 'paid' || payment.substatus !== 'succeeded' ||
        payment.auto_refunded === true || Math.abs(Number(payment.refunded_amount?.amount ?? 0)) > 0) {
      return res.status(200).json({ received: true, ignored: true });
    }

    const checkoutId = String(payment.checkout_configuration_id ?? '');
    if (!checkoutId) return res.status(200).json({ received: true, ignored: true });
    const db = adminDb();
    const matches = await db.collection('orders').where('whop_checkout_id', '==', checkoutId).limit(1).get();
    if (matches.empty) return res.status(200).json({ received: true, ignored: true });
    const orderRef = matches.docs[0].ref;
    const order = matches.docs[0].data();
    const metadataOrderId = String(payment.metadata?.order_id ?? '');
    const paidCents = Math.round(Math.abs(Number(payment.amount_charged?.amount)) * 100);
    const paidCurrency = String(payment.currency ?? payment.amount_charged?.currency ?? '').toLowerCase();
    const expectedCents = Math.round(Number(order.total_amount) * 100);
    if ((metadataOrderId && metadataOrderId !== order.id) || paidCents !== expectedCents ||
        paidCurrency !== String(order.currency).toLowerCase() || order.status !== 'PENDING_PAYMENT') {
      if (order.status === 'FUNDS_HELD' && order.whop_payment_id === payment.id) {
        return res.status(200).json({ received: true, alreadyProcessed: true });
      }
      return res.status(200).json({ received: true, ignored: true });
    }

    await db.runTransaction(async (tx) => {
      const fresh = await tx.get(orderRef);
      if (!fresh.exists) return;
      const current = fresh.data()!;
      if (current.status === 'PENDING_PAYMENT' && current.whop_checkout_id === checkoutId) {
        tx.update(orderRef, {
          status: 'FUNDS_HELD',
          whop_payment_id: String(payment.id ?? event.data!.id),
          private_details_unlocked: true,
          paid_at: new Date(),
          updated_at: new Date(),
        });
      }
    });

    const batch = db.batch();
    for (const [recipientId, suffix, title, message] of [
      [String(order.buyer_id), 'buyer_paid', 'Payment received', 'Your payment was verified by Whop. Your booking details and private order chat are now unlocked.'],
      [String(order.provider_id), 'provider_paid', 'New paid booking', 'A buyer has paid for your service. Open the order to review the brief and schedule.'],
    ] as const) {
      const notificationRef = db.collection('notifications').doc(`${order.id}_${suffix}`);
      batch.set(notificationRef, {
        id: notificationRef.id,
        recipientId,
        orderId: order.id,
        type: 'order_payment_received',
        title,
        message,
        read: false,
        createdAt: new Date(),
      }, { merge: true });
    }
    await batch.commit();
    return res.status(200).json({ received: true, orderId: order.id, status: 'FUNDS_HELD' });
  } catch (error) {
    console.error('Guildwork Whop order webhook failed:', error);
    return res.status(500).json({ error: 'Webhook processing failed; Whop may retry.' });
  }
}
