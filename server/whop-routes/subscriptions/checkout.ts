import {
  createWhopSubscriptionCheckout,
  isWhopLiveConfigured,
  type WhopCheckoutSession,
} from '../../../server/whop.js';
import type { WhopPlanId } from '../../../src/utils/marketplace.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const planId: WhopPlanId = body.planId === 'pro' || body.planId === 'studio' ? body.planId : 'starter';
    const userId = typeof body.userId === 'string' && body.userId.trim() ? body.userId.trim() : 'guest';
    if (planId !== 'starter' && !isWhopLiveConfigured()) {
      return res.status(503).json({ error: 'Whop live setup is incomplete. Check WHOP_API_KEY and WHOP_COMPANY_ID in Vercel Production environment.' });
    }
    const appUrl = process.env.APP_URL?.trim() || `https://${req.headers.host}`;
    const session: WhopCheckoutSession = await createWhopSubscriptionCheckout({ planId, userId, redirectUrl: appUrl });
    if (planId !== 'starter' && !session.checkoutUrl) return res.status(502).json({ error: 'Whop did not return a hosted checkout URL.' });
    return res.status(201).json(session);
  } catch (err) {
    console.error('Whop subscription checkout failed:', err);
    return res.status(502).json({ error: err instanceof Error ? err.message : 'Unable to initialize subscription checkout' });
  }
}
