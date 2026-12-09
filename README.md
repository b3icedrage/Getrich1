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
- The Vercel webhook endpoint at `/api/whop/webhook` verifies Whop signatures, retrieves the payment directly from Whop, checks company, checkout, amount, currency and payment state against the booking, marks the booking paid idempotently, updates the Storage authorization mirror, and attempts an idempotent seller transfer.
- Seller onboarding uses Whop connected accounts and embedded identity/payout components.

## Required production configuration

The app's public Firebase client configuration and Whop checkout credentials already exist in Vercel. The server-only workflows also require:

### Vercel environment variables

Add these under Project → Settings → Environment Variables (Production):

- `FIREBASE_SERVICE_ACCOUNT_JSON` — the full JSON private-key file for a dedicated Firebase service account. Store it as **Sensitive**. Never put it in client-side `VITE_*` variables.
- `FIREBASE_PROJECT_ID` — Firebase project ID.
- `FIREBASE_STORAGE_BUCKET` — the exact Firebase Storage bucket name.
- `FIREBASE_DATABASE_ID` — Firestore database ID; defaults to `ai-studio-f2f56a67-4751-4b1b-b39b-1fcedb8d3f72`.
- `CRON_SECRET` — a random secret used by the scheduled 72-hour cleanup endpoint.

The Firebase service account needs permission to verify Firebase ID tokens, read/write both the named marketplace database and the default authorization-mirror database, and delete expired Storage objects. Use a dedicated service account and least-privilege IAM roles. The Firebase project must also have a `(default)` Firestore database provisioned; the app's marketplace database is a separate named database. Storage Rules deployment may prompt to enable Storage Rules access to Firestore.

### GitHub Actions secrets for publishing Firebase rules

The workflow `.github/workflows/firebase-rules.yml` is **manual only** so a normal application deployment does not silently change live authorization rules for existing users. Add these repository Actions secrets:

- `FIREBASE_SERVICE_ACCOUNT_JSON` — the service-account JSON.
- `FIREBASE_PROJECT_ID` — Firebase project ID (optional; defaults to `getrich1-bde92`).

After reviewing the rule changes and confirming the intended Firebase project, run **Actions → Deploy Firebase security rules → Run workflow**. The workflow deploys both Firestore and Storage rules. Rule files in this repository are not active in Firebase until that workflow succeeds.

### Whop permissions and webhook

The Whop API key used by the server must have permission to create connected seller accounts, create access tokens, read seller ledger/verification status, create checkout configurations, read payments, and transfer funds between accounts. The platform company ID must be set as `WHOP_COMPANY_ID`.

Configure a Whop webhook to send `payment.succeeded` events to:

`https://getrich1.vercel.app/api/whop/webhook`

Set the corresponding signing secret as `WHOP_WEBHOOK_SECRET` in Vercel. The webhook allows payment recovery if the buyer closes the browser before returning from checkout.

## Important payment semantics

The server transfers the seller's service amount (booking subtotal) to the seller's connected Whop account. The platform fee remains with the platform. The transfer credits the seller's Whop account; the seller's actual bank withdrawal is subject to Whop's KYC, payout-method, country and withdrawal rules. This is not an escrow or regulated trust-account claim.

## Local checks

- `bun run build` builds the browser app.
- Firebase security rules are deployed separately through the manual GitHub Actions workflow above.

## MiniPay / Celo service payments

Oryveka supports an additional MiniPay service-payment rail on Celo. This is separate from Whop membership billing: Starter, Pro and Studio subscriptions remain on Whop.

### Existing booking lifecycle

The MiniPay checkout preserves the marketplace's current service lifecycle:

1. Seller submits delivery files.
2. Buyer reviews the delivery and opens booking payment.
3. When the app is opened inside MiniPay, the buyer selects USDC, USDT or cUSD.
4. The backend creates a short-lived payment intent using server-owned booking totals, seller plan and fee schedule.
5. MiniPay sends the ERC-20 transfer to the configured Oryveka treasury.
6. The backend verifies the chain, token contract, sender, treasury recipient, exact transfer amount and receipt before marking the booking paid.
7. The backend calculates the seller's net amount using the existing Starter / Pro / Studio booking-fee ledger and sends the same stablecoin to the seller's verified Celo wallet.
8. The booking is marked completed only after the seller payout receipt is confirmed.

Outside MiniPay, the existing Whop booking checkout remains the fallback. Whop subscriptions are unchanged.

### Celo API routes and Firestore records

- `POST /api/celo/payment-intent` — buyer-authenticated, server-priced payment intent.
- `POST /api/celo/verify-payment` — verifies the ERC-20 transfer and initiates the seller payout.
- `GET /api/celo/wallet/status` — seller wallet status.
- `POST /api/celo/wallet/challenge` and `POST /api/celo/wallet/link` — prove wallet control with a zero-value cUSD transfer to the treasury; the seller pays only the network fee.
- `POST /api/celo/payout/retry` — seller-authenticated retry for an eligible paid booking.

Server-only Firestore collections: `celoPaymentIntents`, `celoTxHashes`, `celoPayouts`, `celoWallets`, and `celoWalletChallenges`. Client Firestore rules do not grant direct writes to these records.

The marketplace data is written to the named Firestore database configured by `FIREBASE_DATABASE_ID`; the Celo integration uses `adminMarketplaceDb()` so it does not accidentally write to the default database.

### Network and stablecoins

Set `CELO_NETWORK=sepolia` for Preview/test environments or `CELO_NETWORK=mainnet` only for an approved live rollout. Default RPCs:

- Celo Sepolia: `https://forno.celo-sepolia.celo-testnet.org` (chain ID 11142220).
- Celo Mainnet: `https://forno.celo.org` (chain ID 42220).

The token registry is maintained in `server/celo.ts` and `src/lib/minipay.ts`. Celo Sepolia currently uses the official test deployments: USDC (6 decimals), test USDT (18 decimals), and USDm/cUSD (18 decimals). Mainnet uses canonical Celo USDC/USDT (6 decimals) and cUSD/USDm (18 decimals). The USDC and USDT `feeCurrency` values are fee adapters, not the ERC-20 token addresses. Do not copy mainnet token addresses into testnet configuration.

### Vercel environment variables

Add these as server-side environment variables. Mark the private key as **Sensitive**. Never prefix any of these with `VITE_`.

- `CELO_NETWORK=sepolia`
- `CELO_RPC_URL=https://forno.celo-sepolia.celo-testnet.org`
- `CELO_TREASURY_ADDRESS` — public address of the dedicated Oryveka test treasury.
- `CELO_TREASURY_PRIVATE_KEY` — private key for that dedicated treasury; testnet only during development.
- `CELO_AUTO_PAYOUT_ENABLED=true` — enable automatic seller payouts in Preview only after the treasury is funded with test tokens and the end-to-end test passes.
- `FIREBASE_DATABASE_ID=ai-studio-f2f56a67-4751-4b1b-b39b-1fcedb8d3f72` — named marketplace Firestore database ID.

The Firebase Admin service account must already have read/write access to the named marketplace database. The treasury must hold each token it pays out. On Celo Sepolia, USDT has no dedicated fee adapter in the current MiniPay token registry; treasury-originated USDT payouts use the USDC fee adapter, so keep test USDC available for network fees.

**Production safety:** keep `CELO_AUTO_PAYOUT_ENABLED=false` until the mainnet treasury, payout limits, key custody, accounting, legal/compliance obligations and a security review are complete. The example uses a server-side private key for a minimal deployment; a production treasury should use KMS/HSM-backed signing or a reviewed payout contract. The payout worker deliberately leaves uncertain broadcasts in `manual_review` rather than automatically retrying and risking a duplicate payment.

### Seller wallet and phone identity

Sellers link their Celo payout wallet from the Provider Dashboard. The app verifies wallet control with an on-chain zero-value cUSD transfer; the wallet address is stored in the private `celoWallets/{uid}` document and is not shown in public seller profiles. If Firebase Authentication has a verified phone-number claim, that E.164 number is stored alongside the wallet record. A missing phone claim remains null.

This release does not infer a wallet address from a phone number. ODIS / SocialConnect phone-to-address lookup is a separate optional integration and should only be enabled when Oryveka has configured its ODIS quota signer, quota funding and trusted MiniPay issuer verification. The verified wallet link is the payout authority.

### MiniPay Developer Mode test

1. Deploy the feature branch to a Vercel Preview URL and configure the testnet environment variables above.
2. Create and fund a dedicated Celo Sepolia treasury wallet with test USDC, USDT, USDm and enough supported fee currency for payouts.
3. In MiniPay, open Settings → About and tap Version repeatedly to reveal Developer Settings.
4. Enable Developer Mode and Use Testnet (Celo Sepolia, chain ID 11142220).
5. Choose Load test page and enter the Vercel Preview HTTPS URL.
6. Sign in to Oryveka with a verified Firebase account and create a real test seller profile.
7. From the seller dashboard, connect and verify the payout wallet. Approve the zero-value cUSD proof transaction.
8. Create a booking from a separate buyer account, accept it as the seller, upload delivery files, and mark the work delivered.
9. Open the booking as the buyer inside MiniPay, select each stablecoin in turn, approve the transfer, and wait for confirmation.
10. Confirm that the booking payment status becomes paid, the seller receives the same stablecoin net of the seller's membership fee, and the payout transaction hash is visible in the private booking record.
11. Test a duplicate verify request, expired payment intent, wrong token, wrong amount, wrong recipient and unlinked seller wallet. None should cause a duplicate payment or payout.

Official testing instructions: https://docs.minipay.xyz/getting-started/test-in-minipay.html

## Base Sepolia USDC escrow (test-only)

The repository now includes a separate non-upgradeable USDC escrow prototype under `contracts/OryvekaUsdcEscrow.sol`. It is hard-locked to chain ID 84532 (Base Sepolia), and the deployment script only permits the Base Sepolia network. It is not connected to live checkout or booking settlement and must not be represented as a production escrow.

- Buyer funds a unique booking escrow with USDC.
- Seller accepts and marks delivery.
- Buyer releases funds after delivery, or can refund before seller acceptance.
- Buyer or seller can open a dispute after acceptance; the configured arbiter resolves it.
- Platform fee is deducted from the seller's gross share.
- No automatic timeout release is implemented.
- The initial contract has an immutable arbiter and fee recipient; deployment choices are irreversible.

See [Base Sepolia escrow setup](docs/BASE_SEPOLIA_ESCROW.md). Install dependencies, then run `bun run escrow:compile` and `bun run escrow:test`. Deployment requires a separately controlled Base Sepolia test wallet and explicit arbiter/fee-recipient addresses. Never commit private keys. Do not deploy or accept real funds; a production version requires independent smart-contract review, wallet ownership confirmation, legal/compliance review, and a separately reviewed integration with booking records and payment/refund policies.
