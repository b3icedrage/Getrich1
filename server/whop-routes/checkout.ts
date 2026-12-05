import { FirebaseRequestAuthError, verifyFirebaseRequest } from '../../server/firebase-admin.js';
import {
  createWhopBookingCheckout,
  isWhopLiveConfigured,
  type WhopCheckoutSession,
} from '../../server/whop.js';
import type { WhopPlanId } from '../../src/utils/marketplace.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    await verifyFirebaseRequest(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const providerId = typeof body.providerId === 'string' ? body.providerId.trim() : '';
    const providerName = typeof body.providerName === 'string' ? body.providerName.trim() : '';
    const hourlyRate = Number(body.hourlyRate);
    const durationHours = Number(body.durationHours);
    const clientPlanId: WhopPlanId = body.clientPlanId === 'pro' || body.clientPlanId === 'studio' ? body.clientPlanId : 'starter';
    if (!providerId || !providerName || !Number.isFinite(hourlyRate) || hourlyRate < 15 || hourlyRate > 2500 || !Number.isFinite(durationHours) || durationHours < 1 || durationHours > 24) {
      return res.status(400).json({ error: 'Invalid booking checkout parameters' });
    }
    if (!isWhopLiveConfigured()) {
      return res.status(503).json({ error: 'Whop live setup is incomplete. Check WHOP_API_KEY and WHOP_COMPANY_ID in Vercel Production environment.' });
    }
    const appUrl = process.env.APP_URL?.trim() || `https://${req.headers.host}`;
    const session: WhopCheckoutSession = await createWhopBookingCheckout({ providerId, providerName, hourlyRate, durationHours, clientPlanId, redirectUrl: appUrl });
    if (!session.checkoutUrl) return res.status(502).json({ error: 'Whop did not return a hosted checkout URL.' });
    return res.status(201).json(session);
  } catch (err) {
    if (err instanceof FirebaseRequestAuthError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('Whop booking checkout failed:', err);
    return res.status(502).json({ error: err instanceof Error ? err.message : 'Unable to create Whop checkout session' });
  }
}
