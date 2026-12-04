import { adminDb, verifyFirebaseRequest } from '../../server/firebase-admin.js';
import { createWhopOrderCheckout } from '../../server/whop.js';

type ServiceType = 'ONLINE' | 'PHYSICAL';

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const buyer = await verifyFirebaseRequest(req);
    const providerId = text(req.body?.providerId, 128);
    const requestedServiceId = text(req.body?.serviceId, 128);
    const serviceType = req.body?.serviceType as ServiceType;
    const scheduledDate = text(req.body?.bookingDetails?.scheduledDate, 20);
    const timeSlot = text(req.body?.bookingDetails?.timeSlot, 48);
    const projectBrief = text(req.body?.bookingDetails?.projectBrief, 2000);
    const address = text(req.body?.bookingDetails?.address, 500);
    const durationHours = Number(req.body?.bookingDetails?.durationHours ?? 1);

    if (!/^[A-Za-z0-9_-]{1,128}$/.test(providerId) ||
        (serviceType !== 'ONLINE' && serviceType !== 'PHYSICAL') ||
        !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate) ||
        !timeSlot || timeSlot.length < 3 ||
        !Number.isInteger(durationHours) || durationHours < 1 || durationHours > 24 ||
        projectBrief.length < 5) {
      return res.status(400).json({ error: 'Complete the service type, date, time, duration and project brief.' });
    }
    const parsedScheduleDate = new Date(`${scheduledDate}T00:00:00.000Z`);
    if (Number.isNaN(parsedScheduleDate.getTime()) ||
        parsedScheduleDate.toISOString().slice(0, 10) !== scheduledDate ||
        scheduledDate < new Date().toISOString().slice(0, 10)) {
      return res.status(400).json({ error: 'Choose a valid service date that is not in the past.' });
    }
    if (serviceType === 'PHYSICAL' && address.length < 8) {
      return res.status(400).json({ error: 'Enter the full service address for an in-person booking.' });
    }

    const db = adminDb();
    const providerRef = db.collection('providers').doc(providerId);
    const [providerSnap, subscriptionSnap] = await Promise.all([
      providerRef.get(),
      db.collection('subscriptions').doc(buyer.uid).get(),
    ]);
    if (!providerSnap.exists) return res.status(404).json({ error: 'Provider service was not found.' });
    const provider = providerSnap.data()!;
    if (provider.isActive !== true || provider.ownerId !== providerId) {
      return res.status(409).json({ error: 'This provider is not currently accepting bookings.' });
    }
    if (provider.ownerId === buyer.uid) return res.status(403).json({ error: 'You cannot book your own service.' });
    if (requestedServiceId && requestedServiceId !== providerId) {
      return res.status(400).json({ error: 'Unknown service listing.' });
    }
    const providerMode = String(provider.serviceMode ?? '');
    if ((serviceType === 'ONLINE' && !['online', 'both'].includes(providerMode)) ||
        (serviceType === 'PHYSICAL' && !['physical', 'both'].includes(providerMode))) {
      return res.status(409).json({ error: 'This provider does not offer the selected service type.' });
    }
    const providerSubaccountId = String(provider.whopConnectedAccountId ?? '');
    if (!/^biz_[A-Za-z0-9]+$/.test(providerSubaccountId)) {
      return res.status(409).json({ error: 'This provider must connect a Whop payout account before accepting escrow-style bookings.' });
    }

    const hourlyRate = Number(provider.hourlyRate);
    if (!Number.isFinite(hourlyRate) || hourlyRate <= 0) return res.status(409).json({ error: 'Provider pricing is unavailable.' });
    const planId = String(subscriptionSnap.data()?.planId ?? 'starter');
    const platformFeePercent = planId === 'studio' ? 0 : planId === 'pro' ? 2 : 8;
    const subtotalCents = Math.round(hourlyRate * durationHours * 100);
    const platformFeeCents = Math.round(subtotalCents * platformFeePercent / 100);
    const totalCents = subtotalCents + platformFeeCents;
    if (totalCents < 100 || totalCents > 25000000) return res.status(400).json({ error: 'Booking total is outside the supported range.' });

    const orderRef = db.collection('orders').doc();
    const now = new Date();
    const bookingDetails = {
      address: serviceType === 'PHYSICAL' ? address : null,
      scheduled_date: scheduledDate,
      time_slot: timeSlot,
      duration_hours: durationHours,
      project_brief: projectBrief,
    };
    const order = {
      id: orderRef.id,
      buyer_id: buyer.uid,
      provider_id: providerId,
      service_id: providerId,
      service_type: serviceType,
      booking_details: bookingDetails,
      total_amount: Number((totalCents / 100).toFixed(2)),
      platform_fee_amount: Number((platformFeeCents / 100).toFixed(2)),
      provider_payout_amount: Number((subtotalCents / 100).toFixed(2)),
      platform_fee_percent: platformFeePercent,
      currency: 'usd',
      whop_payment_id: null,
      whop_transfer_id: null,
      whop_checkout_id: null,
      whop_checkout_url: null,
      provider_whop_subaccount_id: providerSubaccountId,
      status: 'PENDING_PAYMENT',
      payout_status: 'NOT_READY',
      private_details_unlocked: false,
      created_at: now,
      updated_at: now,
    };
    await orderRef.create(order);

    try {
      const appUrl = process.env.APP_URL?.trim() || `https://${req.headers.host}`;
      const redirect = new URL('/', appUrl);
      redirect.searchParams.set('order_id', orderRef.id);
      const checkout = await createWhopOrderCheckout({
        orderId: orderRef.id,
        amountCents: totalCents,
        providerId,
        providerSubaccountId,
        platformFeePercent,
        redirectUrl: redirect.toString(),
      });
      await orderRef.update({
        whop_checkout_id: checkout.checkoutId,
        whop_checkout_url: checkout.checkoutUrl,
        updated_at: new Date(),
      });
      return res.status(201).json({ orderId: orderRef.id, checkoutUrl: checkout.checkoutUrl, checkoutId: checkout.checkoutId, totalAmount: order.total_amount, currency: 'usd' });
    } catch (error) {
      await orderRef.update({ checkout_error: error instanceof Error ? error.message.slice(0, 300) : 'Checkout creation failed', updated_at: new Date() });
      throw error;
    }
  } catch (error) {
    console.error('Guildwork booking checkout failed:', error);
    return res.status(503).json({ error: error instanceof Error ? error.message : 'Unable to create booking checkout.' });
  }
}
