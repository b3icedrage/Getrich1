import {
  createWhopBookingCheckout,
  isWhopLiveConfigured,
  type WhopCheckoutSession,
} from '../../server/whop';
import type { WhopPlanId } from '../../src/utils/marketplace';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const providerId = typeof body.providerId === 'string' ? body.providerId.trim() : '';
    const providerName = typeof body.providerName === 'string' ? body.providerName.trim() : '';
    const hourlyRate = Number(body.hourlyRate);
    const durationHours = Number(body.durationHours);
    const clientPlanId: WhopPlanId =
      body.clientPlanId === 'pro' || body.clientPlanId === 'studio' ? body.clientPlanId : 'starter';

    if (!providerId || !providerName || !Number.isFinite(hourlyRate) ||
        hourlyRate < 15 || hourlyRate > 2500 || !Number.isFinite(durationHours) ||
        durationHours < 1 || durationHours > 24) {
      return res.status(400).json({ error: 'Invalid booking checkout parameters' });
    }

    if (!isWhopLiveConfigured()) {
      return res.status(503).json({
        error: 'Whop live setup is incomplete: add WHOP_API_KEY and WHOP_COMPANY_ID in Vercel.',
      });
    }

    const appUrl = process.env.APP_URL?.trim() || `https://${req.headers.host}`;
    const session: WhopCheckoutSession = await createWhopBookingCheckout({
      providerId, providerName, hourlyRate, durationHours, clientPlanId, redirectUrl: appUrl,
    });

    if (!session.checkoutUrl) {
      return res.status(502).json({ error: 'Whop created a session without returning a hosted checkout URL.' });
    }
    return res.status(201).json(session);
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to create Whop checkout session',
    });
  }
}
