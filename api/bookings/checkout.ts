import { randomUUID } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb, verifyFirebaseRequest } from '../../server/firebase-admin.js';
import { createWhopOrderCheckout } from '../../server/whop.js';
import { SUBSCRIPTION_PLANS, type WhopPlanId } from '../../src/utils/marketplace.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  try {
    const buyer = await verifyFirebaseRequest(req);
    const body = req.body ?? {};
    const providerId = typeof body.providerId === 'string' ? body.providerId.trim() : '';
    const serviceId = typeof body.serviceId === 'string' && body.serviceId.trim() ? body.serviceId.trim() : providerId;
    const serviceType = body.serviceType === 'PHYSICAL' ? 'PHYSICAL' : body.serviceType === 'ONLINE' ? 'ONLINE' : null;
    const scheduledDate = typeof body.scheduledDate === 'string' ? body.scheduledDate.trim() : '';
    const scheduledTime = typeof body.scheduledTime === 'string' ? body.scheduledTime.trim() : '';
    const projectBrief = typeof body.projectBrief === 'string' ? body.projectBrief.trim() : '';
    const locationAddress = typeof body.locationAddress === 'string' ? body.locationAddress.trim() : '';
    const durationHours = Number(body.durationHours);
    if (!providerId || !serviceType || !scheduledDate || !scheduledTime || projectBrief.length < 5 || projectBrief.length > 600 || !Number.isInteger(durationHours) || durationHours < 1 || durationHours > 24 || (serviceType === 'PHYSICAL' && locationAddress.length < 5)) {
      return res.status(400).json({ error: 'Complete the booking details. Physical services require an address; online services require a project brief.' });
    }
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(scheduledDate)) return res.status(400).json({ error: 'Invalid scheduled date.' });

    const db = adminDb();
    const providerSnap = await db.collection('providers').doc(providerId).get();
    if (!providerSnap.exists) return res.status(404).json({ error: 'Provider not found.' });
    const provider = providerSnap.data()!;
    if (provider.isActive !== true || typeof provider.ownerId !== 'string' || provider.ownerId === buyer.uid) return res.status(400).json({ error: 'This provider is not available for booking.' });
    if (serviceType === 'ONLINE' && !['online', 'both'].includes(String(provider.serviceMode))) return res.status(400).json({ error: 'This provider does not offer online services.' });
    if (serviceType === 'PHYSICAL' && !['physical', 'both'].includes(String(provider.serviceMode))) return res.status(400).json({ error: 'This provider does not offer in-person services.' });

    const subscriptionSnap = await db.collection('subscriptions').doc(buyer.uid).get();
    const rawPlan = subscriptionSnap.exists ? subscriptionSnap.data()?.planId : 'starter';
    const planId: WhopPlanId = rawPlan === 'pro' || rawPlan === 'studio' ? rawPlan : 'starter';
    const feePercent = SUBSCRIPTION_PLANS[planId].bookingFeePercent;
    const hourlyRate = Number(provider.hourlyRate);
    if (!Number.isFinite(hourlyRate) || hourlyRate < 1 || hourlyRate > 2500) return res.status(400).json({ error: 'Provider rate is invalid.' });
    const subtotalCents = Math.round(hourlyRate * durationHours * 100);
    const platformFeeCents = Math.round(subtotalCents * feePercent / 100);
    const totalCents = subtotalCents + platformFeeCents;
    const orderId = `ord_${randomUUID().replace(/-/g, '')}`;
    const providerSubaccountId = typeof provider.whopConnectedAccountId === 'string' ? provider.whopConnectedAccountId : null;
    const orderRef = db.collection('orders').doc(orderId);
    await orderRef.create({
      id: orderId,
      buyer_id: buyer.uid,
      provider_id: provider.ownerId,
      provider_profile_id: providerId,
      service_id: serviceId,
      service_type: serviceType,
      booking_details: { scheduledDate, scheduledTime, projectBrief: '', durationHours },
      total_amount: totalCents,
      platform_fee_amount: platformFeeCents,
      provider_payout_amount: subtotalCents,
      platform_fee_percent: feePercent,
      currency: 'usd',
      provider_whop_subaccount_id: providerSubaccountId,
      whop_payment_id: null,
      whop_transfer_id: null,
      whop_checkout_id: null,
      status: 'PENDING_PAYMENT',
      privateDetailsUnlocked: false,
      payoutState: 'NOT_READY',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await orderRef.collection('private').doc('booking_details').create({
      projectBrief,
      ...(serviceType === 'PHYSICAL' ? { locationAddress } : {}),
      createdAt: FieldValue.serverTimestamp(),
    });

    try {
      const appUrl = process.env.APP_URL?.trim() || 'https://getrich1.vercel.app';
      const checkout = await createWhopOrderCheckout({
        orderId, buyerId: buyer.uid, providerId: provider.ownerId,
        providerName: String(provider.fullName ?? 'Guildwork provider'),
        providerWhopSubaccountId: providerSubaccountId,
        totalCents, platformFeePercent: feePercent, currency: 'usd',
        redirectUrl: `${appUrl}/?tab=bookings&order=${encodeURIComponent(orderId)}`,
      });
      await orderRef.update({ whop_checkout_id: checkout.checkoutId, updatedAt: FieldValue.serverTimestamp() });
      return res.status(201).json({ orderId, checkoutId: checkout.checkoutId, checkoutUrl: checkout.checkoutUrl, totalAmount: totalCents, currency: 'usd' });
    } catch (error) {
      await orderRef.update({ checkoutError: error instanceof Error ? error.message.slice(0, 300) : 'Checkout setup failed', updatedAt: FieldValue.serverTimestamp() });
      throw error;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to start booking checkout.';
    const status = /Authentication required|Verify your email/i.test(message) ? 401 : 500;
    return res.status(status).json({ error: message });
  }
}
