import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildBookingCheckoutPayload,
  buildSubscriptionCheckoutPayload,
  getWhopApiBaseUrl,
  verifyWhopWebhookSignature,
} from './whop';

test('verifyWhopWebhookSignature validates Standard Webhooks HMAC-SHA256 signatures', () => {
  const secret = 'ws_test_secret_key_12345';
  const rawBody = JSON.stringify({
    type: 'payment.succeeded',
    data: { id: 'pay_123', final_amount: 14500 },
  });
  const nowSec = 1796365000;
  const webhookId = 'msg_abc123';
  const webhookTimestamp = String(nowSec);

  const signature = crypto
    .createHmac('sha256', Buffer.from(secret, 'utf8'))
    .update(`${webhookId}.${webhookTimestamp}.${rawBody}`, 'utf8')
    .digest('base64');

  const valid = verifyWhopWebhookSignature(
    rawBody,
    {
      webhookId,
      webhookTimestamp,
      webhookSignature: `v1,${signature}`,
    },
    secret,
    nowSec * 1000
  );
  assert.equal(valid.valid, true);

  const tampered = verifyWhopWebhookSignature(
    rawBody.replace('14500', '100'),
    {
      webhookId,
      webhookTimestamp,
      webhookSignature: `v1,${signature}`,
    },
    secret,
    nowSec * 1000
  );
  assert.equal(tampered.valid, false);

  const expired = verifyWhopWebhookSignature(
    rawBody,
    {
      webhookId,
      webhookTimestamp,
      webhookSignature: `v1,${signature}`,
    },
    secret,
    (nowSec + 600) * 1000
  );
  assert.equal(expired.valid, false);
});

test('buildBookingCheckoutPayload builds account_id and variant_id checkout configuration', () => {
  const payload = buildBookingCheckoutPayload({
    companyId: 'biz_123',
    bookingPlanId: 'plan_booking_123',
    providerId: 'prov_1',
    providerName: 'Marcus Chen',
    totalCents: 20520,
    redirectUrl: 'https://example.com',
  }) as { account_id: string; variant_id: string; mode: string; metadata: { total_cents: string } };

  assert.equal(payload.account_id, 'biz_123');
  assert.equal(payload.variant_id, 'plan_booking_123');
  assert.equal(payload.mode, 'payment');
  assert.equal(payload.metadata.total_cents, '20520');
});

test('buildSubscriptionCheckoutPayload builds account_id and variant_id checkout configuration', () => {
  const payload = buildSubscriptionCheckoutPayload({
    companyId: 'biz_123',
    variantId: 'plan_pro_123',
    planId: 'pro',
    userId: 'u_1',
    redirectUrl: 'https://example.com',
  }) as { account_id: string; variant_id: string; mode: string; metadata: { plan_id: string } };

  assert.equal(payload.account_id, 'biz_123');
  assert.equal(payload.variant_id, 'plan_pro_123');
  assert.equal(payload.mode, 'payment');
  assert.equal(payload.metadata.plan_id, 'pro');
});

test('getWhopApiBaseUrl switches between production and sandbox Whop endpoints', () => {
  const prev = process.env.WHOP_SANDBOX;
  try {
    process.env.WHOP_SANDBOX = 'false';
    assert.equal(getWhopApiBaseUrl(), 'https://api.whop.com/api/v1');
    process.env.WHOP_SANDBOX = 'true';
    assert.equal(getWhopApiBaseUrl(), 'https://sandbox-api.whop.com/api/v1');
  } finally {
    if (prev === undefined) {
      delete process.env.WHOP_SANDBOX;
    } else {
      process.env.WHOP_SANDBOX = prev;
    }
  }
});
