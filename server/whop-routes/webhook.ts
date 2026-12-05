import { adminDb } from '../../server/firebase-admin.js';
import { getWhopApiBaseUrl, verifyWhopWebhookSignature } from '../../server/whop.js';

export const config = { api: { bodyParser: false } };

async function readRawBody(req: any): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

type WhopEvent = {
  id?: string;
  type?: string;
  data?: {
    id?: string;
    user_id?: string;
    membership_id?: string;
    metadata?: Record<string, string>;
    [key: string]: unknown;
  };
};

async function handlePaymentSucceeded(event: WhopEvent) {
  const apiKey = process.env.WHOP_API_KEY?.trim();
  const platformId = (process.env.WHOP_PLATFORM_COMPANY_ID || process.env.WHOP_COMPANY_ID || '').trim();
  if (!apiKey || !platformId || !event.data?.id) throw new Error('Whop payment verification is not configured.');

  const response = await fetch(`${getWhopApiBaseUrl()}/payments/${encodeURIComponent(event.data.id)}`, {
    headers: { Authorization: `Bearer ${apiKey}`, 'Api-Version-Date': '2026-12-04' },
  });
  if (!response.ok) throw new Error('Could not retrieve payment from Whop.');
  const payment = await response.json() as {
    id?: string; account_id?: string; checkout_configuration_id?: string | null;
    status?: string; substatus?: string; currency?: string;
    amount_charged?: { amount?: string | number; currency?: string };
    refunded_amount?: { amount?: string | number } | null; auto_refunded?: boolean;
    membership?: { id?: string; current_period_end?: string };
    metadata?: Record<string, string>;
  };
  if (payment.account_id !== platformId || payment.status !== 'paid' || payment.substatus !== 'succeeded' ||
      payment.auto_refunded === true || Math.abs(Number(payment.refunded_amount?.amount ?? 0)) > 0) return;

  const checkoutId = String(payment.checkout_configuration_id ?? '');
  if (!checkoutId) return;
  const db = adminDb();
  const bookingQuery = await db.collection('bookings').where('whopCheckoutId', '==', checkoutId).limit(1).get();
  if (!bookingQuery.empty) {
    const bookingRef = bookingQuery.docs[0].ref;
    const booking = bookingQuery.docs[0].data();
    const amountCents = Math.round(Math.abs(Number(payment.amount_charged?.amount)) * 100);
    const currency = String(payment.currency ?? payment.amount_charged?.currency ?? '').toLowerCase();
    if (amountCents !== Number(booking.totalCents) || currency !== 'usd') {
      throw new Error('Verified Whop payment amount does not match the booking.');
    }
    await db.runTransaction(async (tx) => {
      const fresh = await tx.get(bookingRef);
      if (!fresh.exists) return;
      const current = fresh.data()!;
      if (current.whopCheckoutId !== checkoutId || current.paymentStatus === 'paid') return;
      tx.update(bookingRef, {
        paymentStatus: 'paid',
        status: 'paid_in_escrow',
        whopPaymentId: String(payment.id ?? event.data!.id),
        payoutStatus: 'not_ready',
        paidAt: new Date(),
        updatedAt: new Date(),
      });
    });
    const notificationId = `${bookingRef.id}_payment_held`;
    await db.collection('notifications').doc(notificationId).set({
      id: notificationId,
      recipientId: String(booking.providerOwnerId),
      bookingId: bookingRef.id,
      type: 'payment_received',
      title: 'Booking paid',
      message: 'The customer payment is confirmed and held in Oryveka’s Whop platform balance. Payout follows completion and any dispute checks.',
      read: false,
      createdAt: new Date(),
    }, { merge: true });
    return;
  }

  // Subscription checkout IDs are stored server-side before the customer leaves for Whop.
  const userQuery = await db.collection('users').where('pendingWhopCheckoutId', '==', checkoutId).limit(1).get();
  if (userQuery.empty) return;
  const userRef = userQuery.docs[0].ref;
  const user = userQuery.docs[0].data();
  const tier = user.pendingWhopTier === 'studio' ? 'studio' : user.pendingWhopTier === 'pro' ? 'pro' : 'starter';
  const maxSkills = tier === 'starter' ? 6 : 12;
  const membershipId = String(payment.membership?.id ?? user.whopMembershipId ?? '');
  const now = new Date();
  const periodEnd = String(payment.membership?.current_period_end ?? '');
  const planPrice = tier === 'pro' ? 2900 : tier === 'studio' ? 7900 : 0;
  await userRef.set({
    tier,
    maxSkills,
    whopMembershipId: membershipId,
    pendingWhopCheckoutId: null,
    pendingWhopTier: null,
    subscriptionStatus: 'active',
    updatedAt: now,
  }, { merge: true });
  await db.collection('subscriptions').doc(userQuery.docs[0].id).set({
    userId: userQuery.docs[0].id,
    planId: tier,
    whopMembershipId: membershipId || checkoutId,
    whopCheckoutId: checkoutId,
    status: 'active',
    monthlyPriceCents: planPrice,
    currentPeriodEnd: periodEnd,
    createdAt: now,
    updatedAt: now,
  }, { merge: true });
  const providerRef = db.collection('providers').doc(userQuery.docs[0].id);
  const providerSnap = await providerRef.get();
  if (providerSnap.exists) await providerRef.set({ whopPlanTier: tier, updatedAt: now }, { merge: true });
}

async function handleMembershipInvalid(event: WhopEvent) {
  const db = adminDb();
  const uid = String(event.data?.metadata?.uid ?? event.data?.user_id ?? '');
  let userRef = uid ? db.collection('users').doc(uid) : null;
  if (!userRef && event.data?.membership_id) {
    const match = await db.collection('users').where('whopMembershipId', '==', event.data.membership_id).limit(1).get();
    if (!match.empty) userRef = match.docs[0].ref;
  }
  if (!userRef) return;
  const now = new Date();
  await userRef.set({
    tier: 'starter',
    maxSkills: 6,
    subscriptionStatus: 'inactive',
    updatedAt: now,
  }, { merge: true });
  await db.collection('subscriptions').doc(userRef.id).set({
    userId: userRef.id,
    planId: 'starter',
    status: 'cancelled',
    monthlyPriceCents: 0,
    updatedAt: now,
  }, { merge: true });
  const providerRef = db.collection('providers').doc(userRef.id);
  const providerSnap = await providerRef.get();
  if (providerSnap.exists) await providerRef.set({ whopPlanTier: 'starter', updatedAt: new Date() }, { merge: true });
}

async function handleTransferEvent(event: WhopEvent) {
  const db = adminDb();
  const transferId = String(event.data?.id ?? '');
  const bookingId = String(event.data?.metadata?.bookingId ?? event.data?.metadata?.booking_id ?? '');
  let bookingRef = bookingId ? db.collection('bookings').doc(bookingId) : null;
  if (!bookingRef && transferId) {
    const match = await db.collection('bookings').where('payoutTransferId', '==', transferId).limit(1).get();
    if (!match.empty) bookingRef = match.docs[0].ref;
  }
  if (!bookingRef) return;
  const status = event.type === 'transfer.completed' ? 'settled' : 'failed_needs_review';
  await bookingRef.set({ payoutStatus: status, updatedAt: new Date() }, { merge: true });
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const secret = process.env.WHOP_WEBHOOK_SECRET?.trim();
  if (!secret) return res.status(503).json({ error: 'Whop webhook secret is not configured.' });
  const rawBody = await readRawBody(req);
  const signature = verifyWhopWebhookSignature(rawBody, {
    webhookId: String(req.headers['webhook-id'] ?? ''),
    webhookTimestamp: String(req.headers['webhook-timestamp'] ?? ''),
    webhookSignature: String(req.headers['webhook-signature'] ?? ''),
  }, secret);
  if (!signature.valid) return res.status(401).json({ error: 'Invalid Whop webhook signature.' });

  const eventId = String(req.headers['webhook-id'] ?? '');
  if (!eventId) return res.status(401).json({ error: 'Missing Whop event ID.' });
  const db = adminDb();
  const eventRef = db.collection('webhook_events').doc(eventId);
  try {
    const claim = await db.runTransaction(async (tx) => {
      const snap = await tx.get(eventRef);
      if (snap.exists && snap.data()?.status === 'processed') return false;
      tx.set(eventRef, { eventId, type: 'received', status: 'processing', receivedAt: new Date(), updatedAt: new Date() }, { merge: true });
      return true;
    });
    if (!claim) return res.status(200).json({ received: true, duplicate: true });

    const event = JSON.parse(rawBody) as WhopEvent;
    switch (event.type) {
      case 'payment.succeeded':
        await handlePaymentSucceeded(event);
        break;
      case 'membership.went_invalid':
      case 'membership.deactivated':
        await handleMembershipInvalid(event);
        break;
      case 'transfer.completed':
      case 'transfer.failed':
        await handleTransferEvent(event);
        break;
      default:
        break;
    }
    await eventRef.set({ type: event.type ?? 'unknown', status: 'processed', processedAt: new Date(), updatedAt: new Date() }, { merge: true });
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error('Whop webhook processing failed:', error);
    await eventRef.set({ status: 'failed', error: error instanceof Error ? error.message.slice(0, 500) : 'Unknown error', updatedAt: new Date() }, { merge: true }).catch(() => undefined);
    return res.status(500).json({ error: 'Webhook processing failed; Whop may retry.' });
  }
}
