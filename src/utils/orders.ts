export type OrderServiceType = 'ONLINE' | 'PHYSICAL';
export type OrderStatus = 'PENDING_PAYMENT' | 'FUNDS_HELD' | 'IN_PROGRESS' | 'DELIVERED' | 'COMPLETED_RELEASED' | 'DISPUTED';

export interface OrderBookingDetails {
  address: string | null;
  scheduled_date: string;
  time_slot: string;
  duration_hours: number;
  project_brief: string;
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
  platform_fee_percent: number;
  currency: string;
  whop_payment_id: string | null;
  whop_transfer_id: string | null;
  whop_checkout_id?: string | null;
  whop_checkout_url?: string | null;
  provider_whop_subaccount_id?: string;
  status: OrderStatus;
  payout_status?: 'NOT_READY' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED';
  created_at?: unknown;
  updated_at?: unknown;
}
