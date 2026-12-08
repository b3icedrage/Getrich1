import test from 'node:test';
import assert from 'node:assert/strict';
import { transitionEscrow, type EscrowRecord } from './booking-escrow.js';

const unpaid: EscrowRecord = { state: 'awaiting_payment', buyerId: 'buyer-1', sellerId: 'seller-1' };

test('requires verified payment before seller work can begin', () => {
  assert.throws(() => transitionEscrow(unpaid, { type: 'seller_started', actor: 'seller' }));
  const funded = transitionEscrow(unpaid, { type: 'payment_confirmed', actor: 'system', paymentReference: 'pay-1' });
  assert.equal(funded.state, 'funded');
});

test('delivery and buyer approval are separate from release confirmation', () => {
  const funded = transitionEscrow(unpaid, { type: 'payment_confirmed', actor: 'system', paymentReference: 'pay-1' });
  const delivered = transitionEscrow(funded, { type: 'work_delivered', actor: 'seller', deliveryReference: 'file-manifest-1' });
  const approved = transitionEscrow(delivered, { type: 'buyer_approved', actor: 'buyer', approvalReference: 'approval-1' });
  assert.equal(approved.state, 'release_requested');
  assert.throws(() => transitionEscrow(delivered, { type: 'release_confirmed', actor: 'system', releaseReference: 'tx-1' }));
  const released = transitionEscrow(approved, { type: 'release_confirmed', actor: 'system', releaseReference: 'tx-1' });
  assert.equal(released.state, 'released');
});

test('seller cannot approve on behalf of buyer', () => {
  const funded = transitionEscrow(unpaid, { type: 'payment_confirmed', actor: 'system', paymentReference: 'pay-1' });
  const delivered = transitionEscrow(funded, { type: 'work_delivered', actor: 'seller', deliveryReference: 'file-manifest-1' });
  assert.throws(() => transitionEscrow(delivered, { type: 'buyer_approved', actor: 'buyer', approvalReference: '' }));
});

test('disputes freeze release and refunds are recorded separately', () => {
  const funded = transitionEscrow(unpaid, { type: 'payment_confirmed', actor: 'system', paymentReference: 'pay-1' });
  const disputed = transitionEscrow(funded, { type: 'dispute_opened', actor: 'buyer', disputeReference: 'case-1' });
  assert.equal(disputed.state, 'disputed');
  assert.throws(() => transitionEscrow(disputed, { type: 'buyer_approved', actor: 'buyer', approvalReference: 'approval-1' }));
  const refunded = transitionEscrow(disputed, { type: 'refund_confirmed', actor: 'system', paymentReference: 'refund-1' });
  assert.equal(refunded.state, 'refunded');
});
