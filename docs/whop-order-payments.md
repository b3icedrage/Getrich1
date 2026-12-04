# Guildwork Whop order payments

## Firestore collections

- `orders/{orderId}` is server-owned. Browser clients can read orders where they are the buyer or provider, but cannot create or mutate payment/payout state.
- `orders/{orderId}/private/booking_details` stores the project brief and (for physical work) address until a verified Whop payment webhook arrives.
- `orders/{orderId}/messages/{messageId}` is readable/writable by order participants only after `privateDetailsUnlocked` becomes true.
- `whopWebhookEvents/{webhookId}` is a server-only idempotency ledger.

Amounts are integer minor units (USD cents). The checkout endpoint calculates the buyer plan fee on the server. The Whop checkout charges the buyer total; provider payout is the subtotal (total minus platform fee).

## API routes

- `POST /api/bookings/checkout`: Firebase ID token required. Creates a `PENDING_PAYMENT` order and Whop hosted checkout. Physical bookings require an address; all bookings require schedule and project brief.
- `POST /api/webhooks/whop`: configure this exact URL in Whop Developer → Webhooks. Subscribe to `payment.succeeded`, choose API v1, and set the returned webhook secret as `WHOP_WEBHOOK_SECRET` in Vercel.
- `POST /api/orders/:id/start`: provider-only transition from `FUNDS_HELD` to `IN_PROGRESS`.
- `POST /api/orders/:id/delivered`: provider-only transition from `IN_PROGRESS` to `DELIVERED`.
- `POST /api/orders/:id/release`: buyer-only release request. Calls Whop `POST /api/v1/transfers` with `idempotence_key` set to a stable order-specific value.

## Required Vercel environment

- Existing `FIREBASE_SERVICE_ACCOUNT_JSON`, `FIREBASE_PROJECT_ID`, `WHOP_API_KEY`, and `WHOP_COMPANY_ID`.
- Add `WHOP_WEBHOOK_SECRET` from the Whop webhook creation screen.
- Keep `WHOP_ENABLE_PROVIDER_TRANSFERS` unset or false until Whop confirms transfer permission `payout:transfer_funds`, provider subaccount enrollment, and platform-to-subaccount transfers for Guildwork. Set it to `true` only after a successful sandbox transfer test.
- Provider profiles must be populated by trusted server/admin logic with `whopConnectedAccountId` (a Whop business/subaccount ID) and `whopPayoutReady: true` after onboarding/KYC is confirmed. These fields must never be client-editable.

## Important funds/escrow distinction

A successful payment webhook means Whop reports a successful charge to Guildwork's company account. It does not by itself establish a segregated escrow balance or legal escrow service. The UI therefore calls the state “Payment confirmed”, not “Escrow funded”, and transfer execution is gated behind `WHOP_ENABLE_PROVIDER_TRANSFERS`. A buyer-approved transfer is a separate Whop ledger transfer and is not proof of escrow protection. Confirm the contractual, regulatory, and account-level requirements with Whop before marketing the feature as escrow.

## Rollout checklist

1. Add `WHOP_WEBHOOK_SECRET` to Vercel Production and Preview environments.
2. Configure the Whop webhook URL `https://getrich1.vercel.app/api/webhooks/whop` for `payment.succeeded` (API v1).
3. Deploy the Firestore rules in this branch before using the orders collection.
4. Complete provider subaccount onboarding and set payout readiness server-side.
5. Test checkout, signed webhook delivery, private-details unlock, provider start/deliver, buyer transfer, duplicate webhook, and duplicate release in Whop sandbox.
6. Only then enable `WHOP_ENABLE_PROVIDER_TRANSFERS=true` in production after Whop confirms live transfer permissions.
