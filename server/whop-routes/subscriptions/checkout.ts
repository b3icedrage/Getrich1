import { adminDb, verifyFirebaseRequest } from '../../../server/firebase-admin.js';
import { getWhopApiBaseUrl, isWhopLiveConfigured } from '../../../server/whop.js';
import { SUBSCRIPTION_PLANS, type WhopPlanId } from '../../../src/utils/marketplace.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // The Firebase ID token is the sole source of identity. Never trust a uid
    // supplied in the request body or a browser return URL.
    const user = await verifyFirebaseRequest(req);
    const planId: WhopPlanId = req.body?.planId === 'pro' || req.body?.planId === 'studio'
      ? req.body.planId
      : 'starter';

    if (planId === 'starter') {
      return res.status(400).json({ error: 'Starter is free and does not use Whop checkout.' });
    }
    if (!isWhopLiveConfigured()) {
      return res.status(503).json({ error: 'Whop live setup is incomplete.' });
    }

    const apiKey = process.env.WHOP_API_KEY!.trim();
    const companyId = (process.env.WHOP_PLATFORM_COMPANY_ID || process.env.WHOP_COMPANY_ID || '').trim();
    const variantId = (planId === 'pro' ? process.env.WHOP_PRO_PLAN_ID : process.env.WHOP_STUDIO_PLAN_ID)?.trim();
    if (!variantId) {
      return res.status(503).json({ error: `Missing Whop recurring plan ID for ${planId}.` });
    }

    const db = adminDb();
    const userSnap = await db.collection('users').doc(user.uid).get();
    if (!userSnap.exists) return res.status(404).json({ error: 'User profile not found.' });

    const appUrl = process.env.APP_URL?.trim() || `https://${req.headers.host}`;
    const redirectUrl = new URL(appUrl);
    redirectUrl.searchParams.set('subscription_checkout', 'complete');
    const response = await fetch(`${getWhopApiBaseUrl()}/checkout_configurations`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Api-Version-Date': '2026-12-04',
        'Idempotency-Key': `oryveka-subscription-${user.uid}-${planId}-${new Date().toISOString().slice(0, 7)}`,
      },
      body: JSON.stringify({
        account_id: companyId,
        variant_id: variantId,
        mode: 'payment',
        redirect_url: redirectUrl.toString(),
        metadata: { uid: user.uid, plan: planId, product: 'oryveka_subscription' },
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.error('Whop subscription checkout error:', response.status, detail.slice(0, 500));
      return res.status(502).json({ error: 'Whop could not create the subscription checkout.' });
    }

    const checkout = await response.json() as { id?: string; purchase_url?: string };
    if (!checkout.id || !checkout.purchase_url?.startsWith('https://')) {
      return res.status(502).json({ error: 'Whop returned an incomplete checkout response.' });
    }

    await db.collection('users').doc(user.uid).set({
      pendingWhopCheckoutId: checkout.id,
      pendingWhopTier: planId,
      updatedAt: new Date(),
    }, { merge: true });

    return res.status(201).json({
      checkoutId: checkout.id,
      checkoutUrl: checkout.purchase_url,
      planId,
      status: 'requires_confirmation',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to initialize subscription checkout.';
    const status = message.includes('Authentication') || message.includes('Verify your email') ? 401 : 500;
    return res.status(status).json({ error: message });
  }
}
