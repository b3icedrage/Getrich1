# Oryveka crypto-only payment implementation plan

## Payment policy

Oryveka will accept **cryptocurrency only**. Remove Visa, Mastercard, M-Pesa, card checkout, and mobile-money payment integrations from the product plan.

### Initial supported asset and network
- **USDC on Base** is the first supported payment asset.
- Development and acceptance testing use **Base Sepolia testnet only** and test USDC.
- Mainnet USDC deposits, withdrawals, seller payouts, and customer payment collection remain disabled until the custody design, smart-contract security, operational controls, and applicable legal/compliance requirements are reviewed and explicitly approved.
- Additional crypto assets or networks may be considered later, but must each pass a separate token, chain, custody, liquidity, fee, refund, and security review. Do not imply they are supported at launch.

## Shared crypto escrow lifecycle

Use one provider-neutral booking lifecycle with a crypto payment adapter. A blockchain transaction that transfers tokens into the escrow contract is funding, not seller payout.

Common payment record fields:
- immutable booking ID and idempotency key
- buyer and seller IDs bound to the booking
- asset symbol, token contract address, chain ID, and decimals
- amount in integer token base units (never floating-point arithmetic)
- server-calculated platform fee and seller net amount, including the applicable plan/rate snapshot
- payer address and escrow contract address
- funding transaction hash, block number, confirmation/finality status, and timestamps
- delivery manifest hash, authenticated buyer approval audit reference
- release/refund/dispute transaction hashes and reconciliation state

Track separate states: created, pending, funded_held, failed, release_pending, released, refund_pending, refunded, and disputed. A wallet popup, client callback, or notification is not proof of payment or settlement.

## USDC / Base integration

1. Begin on Base Sepolia only with the existing test contract and test USDC.
2. Verify chain ID, token contract address, booking ID, payer, escrow contract, amount, and transaction receipt server-side.
3. Wait for a defined confirmation/finality policy before marking a booking funded_held.
4. Bind every escrow record to one booking, buyer, seller, asset, amount, and fee snapshot. Prevent duplicate funding and replay.
5. Seller work may start only after verified funding is held.
6. Buyer approval must be authenticated against the buyer account and booking. Record an immutable approval event before requesting contract release.
7. Mark the booking released only after independently verifying the release transaction receipt and expected contract event/balance effects.
8. Disputes freeze release. Refunds and partial allocations must follow the contract's explicit rules and be verified on-chain.
9. Never store seed phrases or private wallet keys on Oryveka servers. Use wallet signing or a separately reviewed secure relayer design.
10. The current Base Sepolia contract is a prototype. Review buyer-signature/release permissions, relayer requirements, arbiter independence, pause/recovery controls, token assumptions, fee handling, and smart-contract security before any mainnet use.

## Booking and settlement rules

- For eligible digital bookings, seller acceptance creates a crypto payment request; work must not start until verified funds are held.
- Funding never triggers a seller payout.
- Seller delivery creates a manifest; files are accessible only through authenticated private view-only preview sessions.
- Only the authenticated buyer bound to the booking can approve.
- Approval requests release; it does not itself prove settlement.
- Disputes freeze release and route the case to an authorized resolution process.
- Notifications never authorize release.
- In-person bookings do not enter the digital deliverable-review escrow flow.
- Calculate plan-based Oryveka fees server-side and bind the fee snapshot to the escrow record. Never trust fee amounts from the browser.

## Security, reliability, and operations

- Validate chain ID and token contract allowlists on every relevant operation.
- Protect against reorgs, replay, duplicate transactions, wrong-chain deposits, wrong-token deposits, amount mismatches, and malicious token contracts.
- Keep an append-only audit trail and reconcile Firestore booking records against on-chain events and escrow balances.
- Add alerts and a manual exception process for missing transactions, stuck releases, failed refunds, disputes, and unsupported deposits.
- Keep storage private and use short-lived authenticated preview access. Do not expose public object URLs or buyer download links.
- Add automated tests for successful/failed funding, duplicate events, wrong chain/token, amount mismatch, unauthorized approval, dispute freeze, refunds, release confirmation, and in-person bookings.

## Production activation gate

Do not enable mainnet deposits or seller payouts until all of the following are approved:
- smart-contract audit and deployment verification
- custody and key-management model, including arbiter controls and recovery
- token and network allowlists and monitoring
- seller onboarding and payout operating model
- refunds, disputes, partial settlements, and customer-support procedures
- applicable legal, regulatory, tax, and compliance obligations in operating markets
- incident response, reconciliation, and operational ownership

No live crypto payment collection is enabled by this plan.

## Current implementation status

This document records the crypto-only product decision and implementation requirements. It does not connect mainnet wallets, collect customer funds, deploy a production escrow contract, or enable seller payouts. The existing Whop post-delivery checkout and immediate-transfer path must not be reused as escrow.