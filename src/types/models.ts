import type { Timestamp } from 'firebase-admin/firestore';

export type MembershipTier = 'starter' | 'pro' | 'studio';
export type BookingStatus =
  | 'pending_payment'
  | 'paid_in_escrow'
  | 'pending'
  | 'confirmed'
  | 'delivered'
  | 'completed'
  | 'cancelled';
export type BookingPayoutStatus =
  | 'not_ready'
  | 'pending'
  | 'processing'
  | 'simulated'
  | 'settled'
  | 'failed_needs_review';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  onboardingCompleted: boolean;
  role: 'member' | 'buyer' | 'seller';
  tier: MembershipTier;
  maxSkills: 6 | 12;
  whopSubaccountId?: string;
  whopMembershipId?: string;
  isAdmin?: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Booking {
  id: string;
  clientId: string;
  clientName: string;
  clientEmail?: string;
  providerId: string;
  providerOwnerId: string;
  providerName: string;
  providerTierAtBooking: MembershipTier;
  serviceMode: 'online' | 'physical';
  scheduledDate: string;
  timeSlot: string;
  durationHours: number;
  taskSummary: string;
  locationDetail: string;
  subtotalCents: number;
  platformFeeCents: number;
  totalCents: number;
  whopCheckoutId: string;
  whopCheckoutUrl?: string;
  whopPaymentId?: string;
  status: BookingStatus;
  paymentStatus: 'pending' | 'paid' | 'refunded';
  payoutStatus: BookingPayoutStatus;
  payoutTransferId?: string;
  payoutFeePercent?: number;
  payoutAmountCents?: number;
  disputeStatus: 'none' | 'open' | 'resolved';
  payoutPaused?: boolean;
  disputeHold?: boolean;
  paidAt?: Timestamp;
  completedAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Review {
  id: string;
  bookingId: string;
  reviewerId: string;
  reviewerName: string;
  providerId: string;
  providerName: string;
  rating: number;
  comment: string;
  status: 'visible' | 'flagged' | 'removed';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface WebhookEvent {
  eventId: string;
  type: string;
  status: 'processing' | 'processed' | 'failed';
  receivedAt: Timestamp;
  processedAt?: Timestamp;
  updatedAt: Timestamp;
  error?: string;
}
