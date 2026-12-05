import React, { useMemo } from 'react';
import { ArrowUpRight, CheckCircle2, Clock3, ShieldCheck, Wallet } from 'lucide-react';
import type { User } from 'firebase/auth';
import { SellerPayoutsView } from './SellerPayoutsView';
import { formatCurrencyCents, SUBSCRIPTION_PLANS, type ServiceBooking, type WhopPlanId } from '../utils/marketplace';

interface ProviderDashboardProps {
  user: User | null;
  bookings: ServiceBooking[];
  currentUserId: string;
  planId: WhopPlanId;
  onMarkDelivered: (bookingId: string, expiresAt: Date) => Promise<void>;
  onRetryPayout: (bookingId: string) => Promise<void>;
  onUpgrade: () => void;
}

export function ProviderDashboard({ user, bookings, currentUserId, planId, onMarkDelivered, onRetryPayout, onUpgrade }: ProviderDashboardProps) {
  const ownBookings = useMemo(() => bookings.filter((booking) => booking.providerOwnerId === currentUserId), [bookings, currentUserId]);
  const pendingPayoutCents = ownBookings.filter((booking) => booking.paymentStatus === 'paid' && booking.payoutStatus !== 'paid').reduce((sum, booking) => sum + Math.max(0, booking.subtotalCents - booking.platformFeeCents), 0);
  const plan = SUBSCRIPTION_PLANS[planId];
  const activeBookings = ownBookings.filter((booking) => !['completed', 'cancelled'].includes(booking.status));

  return (
    <section className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 sm:px-6 lg:py-9">
      <div className="mx-auto max-w-[1240px] space-y-6">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">Provider studio</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Payouts &amp; escrow</h1><p className="mt-1 text-sm text-slate-500">Track booking funds and manage your Whop payout setup.</p></div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
          <article className="col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:col-span-1">
            <div className="flex items-center justify-between"><p className="text-sm font-medium text-slate-500">Available to Withdraw</p><Wallet className="h-5 w-5 text-slate-400" /></div>
            <p className="mt-3 text-xl font-bold text-slate-800">Check Whop balance</p>
            <p className="mt-1 text-xs text-slate-500">Oryveka does not estimate your live payout balance.</p>
            <button onClick={() => document.getElementById('whop-payout-controls')?.scrollIntoView({ behavior: 'smooth' })} className="mt-4 flex h-12 w-full items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700">Open Whop payouts</button>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">
            <div className="flex items-center justify-between"><p className="text-xs font-medium text-slate-500">Pending Seller Payout</p><ShieldCheck className="h-4 w-4 text-emerald-600" /></div>
            <p className="mt-3 text-xl font-bold tabular-nums">{formatCurrencyCents(pendingPayoutCents)}</p>
            <p className="mt-1 text-[11px] leading-4 text-slate-500">Paid bookings awaiting Whop transfer</p>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">
            <p className="text-xs font-medium text-slate-500">Active Plan</p>
            <p className="mt-3 text-lg font-bold">{plan.name}</p>
            <p className="mt-1 text-[11px] text-slate-500">{plan.bookingFeePercent}% platform fee</p>
            <button onClick={onUpgrade} className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700">Upgrade plan <ArrowUpRight className="h-3 w-3" /></button>
          </article>
        </div>

        <div id="whop-payout-controls" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-lg font-bold">Whop Payouts &amp; KYC</h2><p className="mt-1 text-sm text-slate-500">Complete identity verification and connect a supported payout method.</p></div><span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"><Clock3 className="h-4 w-4" />Verification status from Whop</span></div>
          <div className="mt-5"><SellerPayoutsView user={user} /></div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold">Active escrow bookings</h2><p className="mt-1 text-xs text-slate-500">Only bookings assigned to your provider account appear here.</p></div>
          {activeBookings.length === 0 ? <p className="px-5 py-10 text-center text-sm text-slate-500">No active bookings yet.</p> : <div className="divide-y divide-slate-100">{activeBookings.map((booking) => <article key={booking.id} className="grid gap-3 px-5 py-4 md:grid-cols-[1fr_auto_auto] md:items-center"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{booking.clientName || 'Client'} · {booking.taskSummary}</p><p className="mt-1 text-xs text-slate-500">{booking.scheduledDate} · {booking.timeSlot} · Gross {formatCurrencyCents(booking.totalCents)} · Net {formatCurrencyCents(Math.max(0, booking.subtotalCents - booking.platformFeeCents))}</p></div><span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${booking.paymentStatus === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{booking.paymentStatus === 'paid' ? 'Paid in Escrow' : booking.status}</span><div className="flex flex-col gap-2 sm:flex-row"><button disabled={booking.status !== 'confirmed'} onClick={() => void onMarkDelivered(booking.id, new Date(Date.now() + 7 * 86400000))} className="min-h-10 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">Mark Service Delivered</button>{booking.paymentStatus === 'paid' && booking.payoutStatus !== 'paid' && <button onClick={() => void onRetryPayout(booking.id)} className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700">Retry payout</button>}</div></article>)}</div>}
        </div>
        <p className="flex items-start gap-2 text-xs leading-5 text-slate-500"><Clock3 className="mt-0.5 h-4 w-4 shrink-0" />Payout timing, available balances and KYC approval are controlled by Whop and may vary by country. No balance is estimated by Oryveka.</p>
      </div>
    </section>
  );
}
