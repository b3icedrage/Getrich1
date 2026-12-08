/**
 * Server-side booking escrow lifecycle rules.
 *
 * This module is deliberately a pure state machine: callers must authenticate
 * the actor, verify payment-provider/chain receipts, and persist transitions
 * transactionally. A notification is never proof of buyer approval.
 */
export type EscrowState =
  | 'awaiting_payment'
  | 'funded'
  | 'in_progress'
  | 'delivered'
  | 'release_requested'
  | 'released'
  | 'disputed'
  | 'refunded';

export type EscrowActor = 'system' | 'buyer' | 'seller' | 'arbiter';

export interface EscrowRecord {
  state: EscrowState;
  buyerId: string;
  sellerId: string;
  paymentReference?: string;
  deliveryReference?: string;
  approvalReference?: string;
  releaseReference?: string;
  disputeReference?: string;
}

export type EscrowAction =
  | { type: 'payment_confirmed'; actor: 'system'; paymentReference: string }
  | { type: 'seller_started'; actor: 'seller' }
  | { type: 'work_delivered'; actor: 'seller'; deliveryReference: string }
  | { type: 'buyer_approved'; actor: 'buyer'; approvalReference: string }
  | { type: 'release_confirmed'; actor: 'system'; releaseReference: string }
  | { type: 'dispute_opened'; actor: 'buyer' | 'seller'; disputeReference: string }
  | { type: 'refund_confirmed'; actor: 'system'; paymentReference: string };

export function transitionEscrow(record: EscrowRecord, action: EscrowAction): EscrowRecord {
  const required = (value: string | undefined, label: string): string => {
    if (!value || !value.trim()) throw new Error(label + ' is required.');
    return value.trim();
  };

  switch (action.type) {
    case 'payment_confirmed':
      if (record.state !== 'awaiting_payment') throw new Error('Payment can only fund an unpaid booking.');
      return { ...record, state: 'funded', paymentReference: required(action.paymentReference, 'Payment reference') };
    case 'seller_started':
      if (action.actor !== 'seller' || action.actor !== 'seller' || record.state !== 'funded') {
        throw new Error('Only the assigned seller can start funded work.');
      }
      return { ...record, state: 'in_progress' };
    case 'work_delivered':
      if (action.actor !== 'seller' || (record.state !== 'funded' && record.state !== 'in_progress')) {
        throw new Error('Only the assigned seller can deliver work for a funded booking.');
      }
      return { ...record, state: 'delivered', deliveryReference: required(action.deliveryReference, 'Delivery reference') };
    case 'buyer_approved':
      if (action.actor !== 'buyer' || record.state !== 'delivered') {
        throw new Error('Only the buyer can approve work that has been delivered.');
      }
      return { ...record, state: 'release_requested', approvalReference: required(action.approvalReference, 'Approval reference') };
    case 'release_confirmed':
      if (record.state !== 'release_requested' || !record.approvalReference) {
        throw new Error('Funds can only be released after recorded buyer approval.');
      }
      return { ...record, state: 'released', releaseReference: required(action.releaseReference, 'Release reference') };
    case 'dispute_opened':
      if ((action.actor !== 'buyer' && action.actor !== 'seller') ||
          !['funded', 'in_progress', 'delivered', 'release_requested'].includes(record.state)) {
        throw new Error('A dispute cannot be opened in the current booking state.');
      }
      return { ...record, state: 'disputed', disputeReference: required(action.disputeReference, 'Dispute reference') };
    case 'refund_confirmed':
      if (record.state !== 'funded' && record.state !== 'in_progress' && record.state !== 'disputed') {
        throw new Error('This booking is not eligible for a confirmed escrow refund.');
      }
      return { ...record, state: 'refunded', paymentReference: required(action.paymentReference, 'Refund reference') };
  }
}
