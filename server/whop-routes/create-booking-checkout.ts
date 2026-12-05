import crypto from 'node:crypto';
import { adminDb, verifyFirebaseRequest } from '../../server/firebase-admin.js';
import { createWhopInitialBookingCheckout, isWhopLiveConfigured } from '../../server/whop.js';
import { calculateBookingPricing, type WhopPlanId } from '../../src/utils/marketplace.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    if (!isWhopLiveConfigured()) return res.status(503).json({ error: 'Whop checkout is not configured.' });

    const body = req.body ?? {};
    if (body.acceptedPolicies !== true) return res.status(400).json({ error: 'Accept the Terms of Service and Cancellation/Escrow Policy before paying.' });
    const providerId = String(body.providerId ?? '');
    const scheduledDate = String(body.scheduledDate ?? '');
    const timeSlot = String(body.timeSlot ?? '');
    const durationHours = Number(body.durationHours);
    const taskSummary = String(body.taskSummary ?? '').trim();
    const serviceMode = body.serviceMode === 'physical' ? 'physical' : 'online';
    const locationDetail = String(body.locationDetail ?? '').trim();
    if (!providerId || !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate) ||
        timeSlot.length < 3 || !Number.isInteger(durationHours) || durationHours < 1 || durationHours > 24 ||
        taskSummary.length < 5 || taskSummary.length > 600 ||
        (serviceMode === 'physical' && locationDetail.length < 4)) {
      return res.status(400).json({ error: 'Please provide valid booking details.' });
    }

    const db = adminDb();
    const providerRef = db.collection('providers').doc(providerId);
    const [providerSnap, userSnap] = await Promise.all([
      providerRef.get(), db.collection('users').doc(user.uid).get(),
    ]);
    if (!providerSnap.exists || providerSnap.data()?.isActive !== true) {
      return res.status(404).json({ error: 'This provider is unavailable.' });
    }
    const provider = providerSnap.data()!;
    const providerTier = (['pro', 'studio'].includes(String(provider.whopPlanTier)) ? provider.whopPlanTier : 'starter') as WhopPlanId;
    const buyerTier = (['pro', 'studio'].includes(String(userSnap.data()?.tier)) ? userSnap.data()?.tier : 'starter') as WhopPlanId;
    const pricing = calculateBookingPricing(Number(provider.hourlyRate), durationHours, buyerTier);
    const bookingId = `bk_${crypto.randomUUID().replace(/-/g, '')}`;
    const bookingRef = db.collection('bookings').doc(bookingId);
    const now = new Date();

    await bookingRef.create({
      id: bookingId,
      clientId: user.uid,
      clientName: String(user.name ?? user.email ?? 'Oryveka customer').slice(0, 80),
      clientEmail: user.email ?? '',
      providerId,
      providerOwnerId: String(provider.ownerId),
      providerName: String(provider.fullName ?? 'Provider'),
      providerTierAtBooking: providerTier,
      serviceMode,
      scheduledDate,
      timeSlot,
      durationHours,
      taskSummary,
      locationDetail: serviceMode === 'physical' ? locationDetail : 'Online delivery',
      subtotalCents: pricing.subtotalCents,
      platformFeeCents: pricing.platformFeeCents,
      totalCents: pricing.totalCents,
      whopCheckoutId: 'pending_payment',
      paymentStatus: 'pending',
      status: 'pending_payment',
      payoutStatus: 'not_ready',
      disputeStatus: 'none',
      createdAt: now,
      updatedAt: now,
    });

    const appUrl = process.env.APP_URL?.trim() || `https://${req.headers.host}`;
    const returnUrl = new URL(appUrl);
    returnUrl.searchParams.set('booking_id', bookingId);
    const checkout = await createWhopInitialBookingCheckout({
      bookingId,
      uid: user.uid,
      providerId,
      providerName: String(provider.fullName ?? 'Provider'),
      providerTier,
      totalCents: pricing.totalCents,
      redirectUrl: returnUrl.toString(),
    });
    await bookingRef.update({
      whopCheckoutId: checkout.checkoutId,
      whopCheckoutUrl: checkout.checkoutUrl,
      updatedAt: new Date(),
    });
    return res.status(201).json({ bookingId, checkoutId: checkout.checkoutId, checkoutUrl: checkout.checkoutUrl });
  } catch (error) {
    console.error('Initial booking checkout failed:', error);
    const message = error instanceof Error ? error.message : 'Unable to create booking checkout.';
    const status = message.includes('Authentication') || message.includes('Verify your email') ? 401 : 500;
    return res.status(status).json({ error: message });
  }
}
