import 'dotenv/config';
import express from 'express';
import { Readable } from 'node:stream';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  SUBSCRIPTION_PLANS,
  type WhopPlanId,
} from './src/utils/marketplace';
import {
  createWhopBookingCheckout,
  createWhopSubscriptionCheckout,
  isWhopLiveConfigured,
  performWhopMembershipAction,
} from './server/whop';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  // Keep the signed webhook body raw and delegate to the same verified
  // payment-processing handler used by the Vercel serverless route.
  app.post('/api/whop/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const webhookRequest = Readable.from([rawBody]) as Readable & {
      method?: string;
      headers?: typeof req.headers;
    };
    webhookRequest.method = 'POST';
    webhookRequest.headers = req.headers;

    try {
      const webhookHandler = (await import('./server/whop-routes/webhook')).default;
      return await webhookHandler(webhookRequest, res);
    } catch (error) {
      console.error('Whop webhook route failed:', error);
      return res.status(500).json({ error: 'Webhook processing failed.' });
    }
  });

  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      whopLiveConfigured: isWhopLiveConfigured(),
    });
  });

  app.get('/api/whop/config', (_req, res) => {
    res.json({
      mode: isWhopLiveConfigured() ? 'live' : 'sandbox',
      plans: Object.values(SUBSCRIPTION_PLANS),
    });
  });

  app.post('/api/whop/checkout', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const providerId = typeof body.providerId === 'string' ? body.providerId.trim() : '';
      const providerName = typeof body.providerName === 'string' ? body.providerName.trim() : '';
      const hourlyRate = Number(body.hourlyRate);
      const durationHours = Number(body.durationHours);
      const clientPlanId: WhopPlanId =
        body.clientPlanId === 'pro' || body.clientPlanId === 'studio'
          ? body.clientPlanId
          : 'starter';

      if (
        !providerId ||
        !providerName ||
        !Number.isFinite(hourlyRate) ||
        hourlyRate < 15 ||
        hourlyRate > 2500 ||
        !Number.isFinite(durationHours) ||
        durationHours < 1 ||
        durationHours > 24
      ) {
        res.status(400).json({ error: 'Invalid booking checkout parameters' });
        return;
      }

      const appUrl = process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`;
      const session = await createWhopBookingCheckout({
        providerId,
        providerName,
        hourlyRate,
        durationHours,
        clientPlanId,
        redirectUrl: appUrl,
      });

      res.status(201).json(session);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to create Whop checkout session',
      });
    }
  });

  app.post('/api/whop/checkout/:checkoutId/confirm', (_req, res) => {
    res.status(410).json({
      error: 'Manual checkout confirmation is disabled. A Whop payment ID is required and must be verified server-side.',
    });
  });

  app.post('/api/whop/subscriptions/checkout', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const planId: WhopPlanId =
        body.planId === 'pro' || body.planId === 'studio' ? body.planId : 'starter';
      const userId = typeof body.userId === 'string' && body.userId.trim() ? body.userId.trim() : 'guest';

      const appUrl = process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`;
      const session = await createWhopSubscriptionCheckout({
        planId,
        userId,
        redirectUrl: appUrl,
      });

      res.status(201).json(session);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to initialize subscription checkout',
      });
    }
  });

  app.post('/api/whop/subscriptions/:membershipId/action', async (req, res) => {
    try {
      const membershipId = req.params.membershipId?.trim();
      const action = (req.body as { action?: unknown })?.action;
      if (!membershipId || (action !== 'cancel' && action !== 'pause' && action !== 'resume')) {
        res.status(400).json({ error: 'Invalid membership action' });
        return;
      }

      const result = await performWhopMembershipAction(membershipId, action);
      res.json({
        membershipId,
        status: result.status,
        syncedWithWhopApi: result.syncedWithWhopApi,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update subscription',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Guildwork server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
