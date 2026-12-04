import React, { useState } from 'react';
import { BookingDeliverables } from './BookingDeliverables';
import { OrderEscrowTracker } from './OrderEscrowTracker';
import type { MarketplaceOrder } from '../utils/orders';
import {
  formatCurrencyCents,
  type BookingStatus,
  type ServiceBooking,
} from '../utils/marketplace';

interface BookingsViewProps {
  bookings: ServiceBooking[];
  orders?: MarketplaceOrder[];
  currentUserId: string;
  onStartOrderWork?: (orderId: string) => Promise<void>;
  onDeliverOrder?: (orderId: string) => Promise<void>;
  onReleaseOrder?: (orderId: string) => Promise<void>;
  onUpdateBookingStatus: (bookingId: string, nextStatus: BookingStatus) => Promise<void>;
  onSellerDelivered: (bookingId: string, expiresAt: Date) => Promise<void>;
  onApproveAndPay: (bookingId: string) => Promise<void>;
  onRetryPayout: (bookingId: string) => Promise<void>;
  onExploreDirectory: () => void;
}

type BookingFilterTab = 'all' | 'upcoming' | 'completed' | 'cancelled';

export function BookingsView({
  bookings,
  orders = [],
  currentUserId,
  onStartOrderWork,
  onDeliverOrder,
  onReleaseOrder,
  onUpdateBookingStatus,
  onSellerDelivered,
  onApproveAndPay,
  onRetryPayout,
  onExploreDirectory,
}: BookingsViewProps) {
  const [filterTab, setFilterTab] = useState<BookingFilterTab>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredBookings = bookings.filter((b) => {
    if (filterTab === 'upcoming') return b.status === 'pending' || b.status === 'confirmed' || b.status === 'delivered';
    if (filterTab === 'completed') return b.status === 'completed';
    if (filterTab === 'cancelled') return b.status === 'cancelled';
    return true;
  });

  const handleStatus = async (bookingId: string, nextStatus: BookingStatus) => {
    setBusyId(bookingId);
    try {
      await onUpdateBookingStatus(bookingId, nextStatus);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-200 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-950">
            My Bookings
          </h1>
          <p className="text-sm text-zinc-600 mt-1">
            Track requests, seller confirmations, delivered work and payment status.
          </p>
        </div>

        <div className="inline-flex p-1 bg-zinc-100 rounded-lg gap-1 self-start">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'completed', label: 'Completed' },
              { id: 'cancelled', label: 'Cancelled' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterTab === tab.id
                  ? 'bg-white text-zinc-950 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {orders.length > 0 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-white">Escrow-style orders</h2>
            <p className="mt-1 text-xs text-slate-400">Track payment confirmation, delivery and buyer-approved provider payouts.</p>
          </div>
          {orders.map((order) => (
            <OrderEscrowTracker
              key={order.id}
              order={order}
              currentUserId={currentUserId}
              onStartWork={onStartOrderWork}
              onMarkDelivered={onDeliverOrder}
              onReleasePayout={onReleaseOrder}
            />
          ))}
        </div>
      )}

      {filteredBookings.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center">
          <h2 className="text-base font-semibold text-zinc-950">
            No bookings in this view
          </h2>
          <p className="text-sm text-zinc-600 mt-1 mb-5">
            Explore verified specialists to schedule your next online or physical service task.
          </p>
          <button
            type="button"
            onClick={onExploreDirectory}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
          >
            Browse Directory
          </button>
        </div>
      ) : (
        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-500">
                  <th className="py-3.5 px-5">Specialist &amp; Scope</th>
                  <th className="py-3.5 px-4">Schedule</th>
                  <th className="py-3.5 px-4">Delivery</th>
                  <th className="py-3.5 px-4">Payment</th>
                  <th className="py-3.5 px-4 text-right">Total</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-sm">
                {filteredBookings.map((booking) => {
                  const isTerminal =
                    booking.status === 'completed' || booking.status === 'cancelled';
                  const isProvider = booking.providerOwnerId === currentUserId;
                  return (
                    <tr
                      key={booking.id}
                      className="hover:bg-zinc-50/70 transition-colors"
                    >
                      <td className="py-4 px-5 max-w-xs">
                        <div className="font-semibold text-zinc-950">
                          {booking.providerName}
                          {isProvider ? ' (Incoming)' : ''}
                        </div>
                        <div className="text-xs text-zinc-600 mt-0.5 line-clamp-2">
                          {booking.taskSummary}
                        </div>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs tabular-nums text-zinc-900">
                          {booking.scheduledDate}
                        </div>
                        <div className="text-xs text-zinc-500 mt-0.5">
                          {booking.timeSlot} · {booking.durationHours}h
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div className="text-xs font-medium text-zinc-900 capitalize">
                          {booking.serviceMode === 'online' ? 'Online' : 'In-Person'}
                        </div>
                        <div className="text-xs text-zinc-500 mt-0.5 max-w-[180px] truncate">
                          {booking.locationDetail}
                        </div>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs text-zinc-800">
                          {booking.paymentStatus === 'paid' ? 'Paid' : 'Pay after approval'}
                        </div>
                        <div className="text-xs text-zinc-500 capitalize mt-0.5">
                          Payment: {booking.paymentStatus}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap font-mono text-sm font-semibold tabular-nums text-zinc-950">
                        {formatCurrencyCents(booking.totalCents)}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold capitalize ${
                            booking.status === 'completed'
                              ? 'text-emerald-700'
                              : booking.status === 'cancelled'
                                ? 'text-red-700'
                                : booking.status === 'confirmed'
                                  ? 'text-blue-700'
                                  : booking.status === 'delivered'
                                    ? 'text-violet-700'
                                  : 'text-amber-700'
                          }`}
                        >
                          {booking.status}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        {(booking.status === 'confirmed' || booking.status === 'delivered' || booking.status === 'completed' || booking.paymentStatus === 'paid') && (
                          <div className="min-w-[220px]">
                            <BookingDeliverables booking={booking} isSeller={isProvider} onSellerDelivered={onSellerDelivered} />
                          </div>
                        )}
                        {booking.status === 'delivered' && (
                          <div className="min-w-[220px]">
                            <BookingDeliverables booking={booking} isSeller={isProvider} onSellerDelivered={onSellerDelivered} />
                            {!isProvider && (
                              <button
                                type="button"
                                disabled={busyId === booking.id}
                                onClick={async () => {
                                  setBusyId(booking.id);
                                  try { await onApproveAndPay(booking.id); }
                                  finally { setBusyId(null); }
                                }}
                                className="mt-2 rounded-md bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                              >
                                {busyId === booking.id ? 'Opening Whop...' : 'Approve & Pay'}
                              </button>
                            )}
                          </div>
                        )}
                        {isProvider && booking.paymentStatus === 'paid' && booking.payoutStatus !== 'paid' && (
                          <button
                            type="button"
                            disabled={busyId === booking.id}
                            onClick={async () => {
                              setBusyId(booking.id);
                              try { await onRetryPayout(booking.id); }
                              finally { setBusyId(null); }
                            }}
                            className="mt-2 rounded-md border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                          >
                            {busyId === booking.id ? 'Checking...' : 'Retry seller payout'}
                          </button>
                        )}
                        {!isTerminal ? (
                          <div className="flex flex-col items-end gap-2">
                            {isProvider && booking.status === 'pending' ? (
                              <button
                                type="button"
                                disabled={busyId === booking.id}
                                onClick={() => handleStatus(booking.id, 'confirmed')}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
                              >
                                {busyId === booking.id ? 'Saving...' : 'Accept request'}
                              </button>
                            ) : (
                              <span className="text-xs text-zinc-500">
                                {booking.status === 'pending' ? 'Awaiting seller response' : booking.status === 'delivered' ? 'Awaiting your approval' : 'Awaiting work delivery'}
                              </span>
                            )}
                            {(isProvider && booking.status === 'pending' || !isProvider && booking.status === 'pending') && (
                              <button
                                type="button"
                                disabled={busyId === booking.id}
                                onClick={() => handleStatus(booking.id, 'cancelled')}
                                className="px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md disabled:opacity-50 cursor-pointer"
                              >
                                {isProvider ? 'Decline' : 'Cancel request'}
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-400">Closed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
