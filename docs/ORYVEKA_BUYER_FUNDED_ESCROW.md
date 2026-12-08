# Oryveka buyer-funded escrow workflow (implementation plan)

## Required lifecycle

1. Booking is accepted and the buyer completes payment before work starts.
2. A verified payment-provider or on-chain receipt moves the booking from `awaiting_payment` to `funded`.
3. The assigned seller works and uploads a delivery manifest.
4. The buyer receives a notification and reviews files through authenticated, short-lived, view-only delivery sessions.
5. An authenticated buyer approval records an immutable approval reference and requests release.
6. Release is complete only after a verified escrow transaction receipt; a notification or client-side status update is not settlement proof.

## State machine added

`shared/booking-escrow.ts` defines the pure lifecycle transitions and `shared/booking-escrow.test.ts` exercises payment gating, approval separation, dispute freeze, and refund state.

## Critical integration requirements before production

- Do not use the existing `booking-checkout` route as escrow: it currently permits checkout only after delivery.
- Do not invoke `transferBookingToSeller` from a payment webhook for escrow bookings. A successful buyer charge is funding, not seller payout.
- Existing Whop transfers are not evidence that funds are held in an escrow account. A payment provider must explicitly support the required custody/escrow arrangement, or the Base USDC contract must be deployed and integrated.
- The Base Sepolia contract currently supports a test flow only. The current immutable arbiter/fee recipient setup is not production-ready.
- Store a unique escrow/booking binding, buyer, seller, amount, currency, fee schedule, payment receipt, delivery manifest hash, approval audit record, dispute state, and release transaction.
- All state changes must be authenticated and committed in Firestore transactions. Verify webhook signatures and chain receipts server-side. Make funding, approval, and release idempotent.
- File viewing must use private storage and short-lived authenticated streaming/proxy access. Remove public and signed-download URLs from the buyer UI. Browser viewing cannot prevent screenshots, screen recording, or external capture. Unknown formats need safe conversion or a clear unsupported-preview message.
- Keep live payments disabled until provider custody, security review, legal/compliance, and refund/dispute policy are approved.

## Current status

This is a tested domain foundation, not a deployed payment system. It does not yet create a checkout, hold real funds, render files, or release a seller payment. The production booking/payment routes must be migrated together; changing only the UI would create a misleading and unsafe payment flow.
