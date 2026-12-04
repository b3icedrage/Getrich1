# Getrich1

Getrich1 is a service marketplace with buyer requests, seller acceptance, work delivery, buyer approval, Whop payment verification and connected-account seller transfers.

## Current implementation

- Booking requests are created before payment.
- Sellers receive in-app booking notifications and can accept or decline.
- Sellers can upload multiple delivery files to private Firebase Storage.
- Buyer downloads are blocked by Storage Rules until the booking is paid.
- Delivery access expires after 72 hours; Storage Rules enforce the cutoff, while Vercel's Hobby plan runs physical cleanup daily, so object deletion can lag the access cutoff by up to 24 hours.
- Because Firebase Storage Rules can read only the default Firestore database when multiple databases are active, a server-only `storageBookings` authorization mirror is maintained in the default database. The marketplace's main data remains in its named Firestore database.
- Buyer checkout is created only after a seller submits work.
- The server verifies the Whop payment against the booking and then attempts an idempotent transfer to the seller's connected Whop account.
- Seller onboarding uses Whop connected accounts and embedded identity/payout components.

## Required production configuration

The app's public Firebase client configuration and Whop checkout credentials already exist in Vercel. The new server-only workflows also require:

### Vercel environment variables

Add these under Project → Settings → Environment Variables (Production):

- `FIREBASE_SERVICE_ACCOUNT_JSON` — the full JSON private-key file for a dedicated Firebase service account. Store it as **Sensitive**. Never put it in client-side `VITE_*` variables.
- `FIREBASE_PROJECT_ID` — Firebase project ID.
- `FIREBASE_STORAGE_BUCKET` — the exact Firebase Storage bucket name (already configured in the project).
- `FIREBASE_DATABASE_ID` — Firestore database ID; defaults to `ai-studio-f2f56a67-4751-4b1b-b39b-1fcedb8d3f72`.
- `CRON_SECRET` — a random secret used by the scheduled 72-hour cleanup endpoint (already configured in Vercel).

The Firebase service account needs permission to verify Firebase ID tokens, read/write both the named marketplace database and the default authorization-mirror database, delete expired Storage objects, and deploy Firestore/Storage rules. Use a dedicated service account and least-privilege IAM roles. The Firebase project must also have a `(default)` Firestore database provisioned; the app's marketplace database is a separate named database. On first Storage Rules deployment, approve Firebase's prompt to enable Storage Rules access to Firestore.

### GitHub Actions secrets for publishing Firebase rules

The workflow `.github/workflows/firebase-rules.yml` is manual. Add these repository Actions secrets:

- `FIREBASE_SERVICE_ACCOUNT_JSON` — same service-account JSON.
- `FIREBASE_PROJECT_ID` — Firebase project ID.

Then run **Actions → Deploy Firebase security rules → Run workflow**. The rule files in this repository are not active in Firebase until that workflow succeeds.

### Whop permissions and webhook

The Whop API key used by the server must have permission to create connected seller accounts, create access tokens, read seller ledger/verification status, create checkout configurations, read payments, and transfer funds between accounts. The platform company ID must be set as `WHOP_COMPANY_ID`.

Configure a Whop webhook to send `payment.succeeded` events to:

`https://getrich1.vercel.app/api/whop/webhook`

Set the corresponding signing secret as `WHOP_WEBHOOK_SECRET` in Vercel. The webhook allows payment recovery if the buyer closes the browser before returning from checkout.

## Important payment semantics

The server transfers the seller's service amount (booking subtotal) to the seller's connected Whop account. The platform fee remains with the platform. The transfer credits the seller's Whop account; the seller's actual bank withdrawal is subject to Whop's KYC, payout-method, country and withdrawal rules. This is not an escrow or regulated trust-account claim.

## Local checks

- `bun run build` builds the browser app.
- Firebase security rules must be deployed separately using the workflow above.
