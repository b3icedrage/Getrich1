export type OrderServiceType = 'ONLINE' | 'PHYSICAL';
export type OrderStatus = 'PENDING_PAYMENT' | 'FUNDS_HELD' | 'IN_PROGRESS' | 'DELIVERED' | 'COMPLETED_RELEASED' | 'DISPUTED';

export interface OrderBookingDetails {
  scheduledDate: string;
  scheduledTime: string;
  projectBrief: string;
  locationAddress?: string;
  durationHours: number;
}

export interface MarketplaceOrder {
  id: string;
  buyer_id: string;
  provider_id: string;
  service_id: string;
  service_type: OrderServiceType;
  booking_details: OrderBookingDetails;
  total_amount: number;
  platform_fee_amount: number;
  provider_payout_amount: number;
  currency: string;
  whop_payment_id: string | null;
  whop_transfer_id: string | null;
  whop_checkout_id?: string | null;
  status: OrderStatus;
  privateDetailsUnlocked: boolean;
  payoutState?: 'NOT_READY' | 'PROCESSING' | 'FAILED' | 'PAID';
  createdAt?: unknown;
  updatedAt?: unknown;
}
