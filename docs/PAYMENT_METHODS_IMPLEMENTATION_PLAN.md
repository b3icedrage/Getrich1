# Oryveka payment methods implementation plan

## Selected launch methods

- Visa / Mastercard
- USDC
- M-Pesa (Kenya)

**Safety gate:** all customer-facing live payment collection, deposits, payouts, and contract settlement remain disabled until the custody model, provider contracts, security review, refunds/chargebacks, and applicable legal/compliance requirements have been verified and approved. Test environments only before that gate.

## One booking lifecycle, three payment adapters

Keep the booking and escrow lifecycle provider-neutral. Each method adapter creates a payment intent and reports a verified funding result; none may directly pay the seller.

Common payment intent fields:
- immutable booking ID and idempotency key
- buyer and seller IDs bound to the booking
- payment method (card, usdc, mpesa)
- amount in integer minor units and ISO currency (never floating-point money)
- quoted platform fee and seller net amount, with the applicable plan/rate snapshot
- provider reference, provider event reference, timestamps, and reconciliation status
- escrow/custody reference and eventual release/refund references

Payment states should distinguish at least created, pending, funded_held, failed, release_pending, released, refund_pending, refunded, and disputed. A payment notification or client callback is not proof of funding or settlement.

## Method-specific integration requirements

### Visa / Mastercard
- Use a payment provider that explicitly supports the intended marketplace custody/escrow or delayed seller settlement model in Oryveka's operating jurisdictions.
- Use hosted checkout or provider tokenization; Oryveka must never store raw PAN or CVV.
- Require server-verified, signature-checked webhooks and reconcile amount, currency, booking, buyer, and provider payment reference.
- Handle 3-D Secure / SCA where required, authorization versus capture semantics, refunds, disputes, and chargebacks.
- Do not assume an ordinary card charge or a delayed transfer is legally equivalent to escrow.

### USDC
- Begin on Base Sepolia only, using test USDC and the existing test contract.
- Verify chain ID, token contract address, booking ID, payer, recipient/escrow contract, amount, and transaction receipt on the server.
- Wait for the configured confirmation/finality policy before marking a booking funded_held.
- Bind buyer approval to the correct booking and delivery manifest; record approval before requesting release.
- Verify the release transaction and emitted contract event before marking funds released.
- The current Base Sepolia contract is a prototype. Its buyer-signature/release permissions, relayer needs, arbiter model, pause/recovery controls, and production token/network configuration must be reviewed before production use.

### M-Pesa
- Evaluate Safaricom Daraja or an authorized payment aggregator for STK Push/PayBill/Till collection and callback reconciliation.
- Confirm whether the provider and merchant arrangement can legally and operationally hold funds and make conditional seller payouts. A successful M-Pesa collection into an ordinary merchant account is not escrow.
- Verify callback authenticity using the provider's supported verification mechanism; reconcile checkout/request IDs, receipt number, amount, currency, payer, and booking server-side.
- Support pending, timeout, cancellation, reversal, duplicate callback, and manual reconciliation cases.
- Use KES amounts in integer cents and preserve the M-Pesa receipt as an audit reference.

## Booking and settlement rules

1. For eligible digital bookings, seller acceptance creates a payment request; work must not start until verified funds are held.
2. A verified funding event changes the escrow record to funded; it does not trigger seller payout.
3. Seller delivery creates a manifest and makes files available only through authenticated, private, view-only preview sessions.
4. Only the authenticated buyer bound to the booking can approve. Persist an immutable approval audit record and idempotency key.
5. Approval requests release. The booking becomes released only after provider/chain settlement is independently verified.
6. Disputes freeze release and route the case to an authorized resolution process. Refunds and partial allocations must be provider/contract-supported and independently verified.
7. Notifications never authorize release. In-person bookings do not enter the digital deliverable-review flow.
8. Enforce plan-based platform fees from a server-side snapshot. Never trust fee amounts sent by the browser.

## Security, reliability, and operations

- Verify all provider webhook signatures and reject stale/replayed events; process events idempotently.
- Use server-side authentication and authorization for every booking, funding, delivery, approval, dispute, refund, and release action.
- Store secrets only in server-side environment variables/secret management; never commit keys or ask users to paste private keys into chat.
- Keep an append-only payment/escrow audit trail and reconcile provider balances, chain events, and booking records.
- Add alerts and a manual exception queue for mismatched amounts, missing callbacks, reorgs, chargebacks, failed releases, and refunds.
- Keep storage private and use short-lived authenticated preview access. Do not expose public object URLs or buyer download links.
- Add automated tests for success, failure, duplicate events, invalid signatures, amount mismatch, unauthorized approval, disputes, refunds, chargebacks, chain reorg/finality, and in-person bookings.

## Provider selection gate

Do not select a provider based on checkout availability alone. Before integration, document for each candidate:
- Kenya availability and supported merchant/business types
- ability to hold funds or conditionally settle to third-party sellers
- custody/escrow legal model, safeguarding, insolvency treatment, and fees
- seller onboarding/KYC and payout countries/currencies
- refunds, partial refunds, disputes, chargebacks, reversals, and reserves
- webhook authentication, idempotency, reconciliation exports, and sandbox quality
- contract terms and regulatory/compliance responsibilities

No card, M-Pesa, or mainnet USDC provider is approved by this plan. Provider selection and live activation require a separate explicit review and approval.

## Current implementation status

This document records the selected methods and technical requirements. It does not connect live providers, collect money, deploy the escrow contract, or enable seller payouts. The current Whop post-delivery checkout and immediate-transfer path must not be reused as escrow.
