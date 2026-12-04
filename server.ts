import 'dotenv/config';
import express from 'express';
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
  verifyWhopWebhookSignature,
  type WhopCheckoutSession,
} from './server/whop';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const checkoutSessions = new Map<string, WhopCheckoutSession>();
const webhookEventsLog: Array<{ id: string; type: string; receivedAt: string }> = [];

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  // Webhook endpoint needs raw body before express.json()
  app.post(
    '/api/whop/webhooks',
    express.raw({ type: 'application/json' }),
    (req, res) => {
      const secret = process.env.WHOP_WEBHOOK_SECRET?.trim() ?? '';
      const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
      const webhookId = String(req.header('webhook-id') ?? '');
      const webhookTimestamp = String(req.header('webhook-timestamp') ?? '');
      const webhookSignature = String(req.header('webhook-signature') ?? '');

      const verification = verifyWhopWebhookSignature(
        rawBody,
        { webhookId, webhookTimestamp, webhookSignature },
        secret
      );

      if (!verification.valid) {
        res.status(401).json({ error: verification.reason ?? 'Invalid webhook signature' });
        return;
      }

      try {
        const parsed = JSON.parse(rawBody) as { type?: string; data?: { id?: string } };
        webhookEventsLog.unshift({
          id: webhookId,
          type: String(parsed.type ?? 'unknown'),
          receivedAt: new Date().toISOString(),
        });
        if (webhookEventsLog.length > 25) webhookEventsLog.pop();
        res.status(200).json({ received: true });
      } catch {
        res.status(400).json({ error: 'Malformed JSON payload' });
      }
    }
  );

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

      checkoutSessions.set(session.checkoutId, session);
      res.status(201).json(session);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to create Whop checkout session',
      });
    }
  });

  app.post('/api/whop/checkout/:checkoutId/confirm', (req, res) => {
    const checkoutId = req.params.checkoutId?.trim();
    if (!checkoutId) {
      res.status(400).json({ error: 'Missing checkoutId' });
      return;
    }

    const existing = checkoutSessions.get(checkoutId);
    if (!existing) {
      res.status(404).json({ error: 'Checkout session not found' });
      return;
    }

    const updated: WhopCheckoutSession = {
      ...existing,
      status: 'paid',
    };
    checkoutSessions.set(checkoutId, updated);
    res.json(updated);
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

      checkoutSessions.set(session.checkoutId, session);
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
