# Guildwork Whop order and payout flow

## Firestore schema

New bookings create a server-owned document in `orders/{orderId}` with:

- `id`, `buyer_id`, `provider_id`, `service_id`
- `service_type`: `ONLINE` or `PHYSICAL`
- `booking_details`: `address`, `scheduled_date`, `time_slot`, `duration_hours`, `project_brief`
- `total_amount`, `platform_fee_amount`, `provider_payout_amount`, `platform_fee_percent`, `currency`
- `whop_payment_id`, `whop_transfer_id`, `whop_checkout_id`, `whop_checkout_url`
- `provider_whop_subaccount_id`, `status`, `payout_status`, timestamps

Amounts are stored as major currency units (for example, 125.00 USD), not cents. Provider pricing and buyer plan fee are loaded from Firestore on the server; client-submitted totals are ignored. The existing app has provider profiles rather than a separate services collection, so `service_id` currently references the provider profile ID.

## Endpoints

- `POST /api/bookings/checkout`: verifies Firebase ID token, validates online/physical intake, computes totals, writes the order and creates a Whop checkout configuration.
- `POST /api/webhooks/whop`: verifies Whop's signed raw request, retrieves the payment from Whop, checks company, amount, currency and checkout ID, then marks the order `FUNDS_HELD`.
- `POST /api/orders/:id/start`: assigned provider starts work.
- `POST /api/orders/:id/deliver`: assigned provider marks the service delivered.
- `POST /api/orders/:id/release`: only the buyer can initiate the provider transfer.
- `POST /api/webhooks/whop` also consumes Whop `transfer.completed` and `transfer.failed` events so the order is only marked released when Whop confirms success.

Order writes are server-only. Buyer and provider can read order data as participants; providers cannot read a pending-payment order. The private `orders/{id}/messages` subcollection is readable/writable only by the two participants after payment is confirmed.

## Whop configuration

Keep the existing server-side `WHOP_API_KEY`, `WHOP_COMPANY_ID`, `WHOP_WEBHOOK_SECRET`, `WHOP_SANDBOX` and `APP_URL` settings. Never expose the API key or webhook secret as Vite variables.

The Whop API key needs checkout configuration creation, payment read, `payout:transfer_funds`, and webhook receive permissions for both payments and transfers. Configure the Whop webhook URL as `https://getrich1.vercel.app/api/webhooks/whop` and subscribe to:

- `payment.succeeded`
- `transfer.completed`
- `transfer.failed`

Save that endpoint's signing secret as `WHOP_WEBHOOK_SECRET`.

The Firebase server routes require `FIREBASE_SERVICE_ACCOUNT_JSON` in Vercel. The GitHub Actions Firebase deployment also requires the repository secret with that name. The service account must have permission to inspect/use Google APIs (grant `roles/serviceusage.serviceUsageConsumer`) as well as permission to deploy Firestore rules/indexes; the previous deployment attempt reached Google but was denied with a 403 on `serviceusage.services.get`. Firestore rules and indexes are deployed by the Firebase workflow when changes reach `main`.

## Important payment boundary

This implementation is an escrow-style delayed-transfer workflow, not a regulated or segregated escrow account. Whop payment success means the platform received a payment; it does not guarantee that funds are segregated or immune from Whop settlement, reserves, refunds, disputes or payout terms. A provider transfer is requested only after buyer approval and is marked complete only after Whop confirms the transfer. The platform fee remains in the platform account; Whop processing/transfer fees may be separate.

Whop's current documented transfer API is `POST https://api.whop.com/api/v1/transfers` with `type: "balance"` and an `idempotence_key`. The implementation follows that current endpoint rather than the older `/api/v2/transfers` path.
