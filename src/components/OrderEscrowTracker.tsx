import React, { useState } from 'react';
import { BadgeCheck, Check, CircleDollarSign, Clock3, PackageCheck, ShieldCheck } from 'lucide-react';
import type { MarketplaceOrder } from '../types/orders';

interface OrderEscrowTrackerProps {
  order: MarketplaceOrder;
  currentUserId: string;
  busy?: boolean;
  onApproveRelease: (orderId: string) => Promise<void>;
  onStartWork: (orderId: string) => Promise<void>;
  onMarkDelivered: (orderId: string) => Promise<void>;
}

const steps = [
  { key: 'held', title: 'Payment confirmed', detail: 'Whop confirms the buyer payment.', icon: ShieldCheck },
  { key: 'progress', title: 'Work in progress', detail: 'Provider is working on the booking.', icon: Clock3 },
  { key: 'delivered', title: 'Marked delivered', detail: 'Provider submits the completed work.', icon: PackageCheck },
  { key: 'released', title: 'Provider paid', detail: 'Buyer approval triggers the transfer.', icon: CircleDollarSign },
] as const;

export function OrderEscrowTracker({ order, currentUserId, busy = false, onApproveRelease, onStartWork, onMarkDelivered }: OrderEscrowTrackerProps) {
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const isBusy = busy || actionBusy;
  const runAction = async (action: (orderId: string) => Promise<void>) => {
    setActionBusy(true);
    setActionError('');
    try { await action(order.id); }
    catch (error) { setActionError(error instanceof Error ? error.message : 'Order update failed.'); }
    finally { setActionBusy(false); }
  };
  const isBuyer = currentUserId === order.buyer_id;
  const isProvider = currentUserId === order.provider_id;
  const currentStep = order.status === 'COMPLETED_RELEASED' ? 4 : order.status === 'DELIVERED' ? 3 : order.status === 'IN_PROGRESS' ? 2 : order.status === 'FUNDS_HELD' ? 1 : 0;
  const currency = (order.currency || 'usd').toUpperCase();
  const total = new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(order.total_amount / 100);
  const payout = new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(order.provider_payout_amount / 100);
  const canRelease = isBuyer && ['FUNDS_HELD', 'DELIVERED'].includes(order.status) && order.status !== 'COMPLETED_RELEASED';
  const canStart = isProvider && order.status === 'FUNDS_HELD';
  const canDeliver = isProvider && ['FUNDS_HELD', 'IN_PROGRESS'].includes(order.status);

  return (
    <section className="rounded-2xl border border-emerald-500/25 bg-[#131B2E] p-5 text-slate-100 shadow-xl shadow-black/20 sm:p-6" aria-label="Order payment and delivery status">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-[11px] font-bold uppercase tracking-[.16em] text-emerald-300">Guildwork order</p><h3 className="mt-1 text-lg font-extrabold text-white">Payment &amp; delivery tracker</h3><p className="mt-1 text-xs text-slate-400">Order {order.id}</p></div>
        <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-[11px] font-bold text-emerald-200">{order.status.replaceAll('_', ' ')}</span>
      </div>
      <div className="mt-6 grid grid-cols-4 gap-2">
        {steps.map((step, index) => {
          const done = currentStep >= index + 1;
          const active = currentStep === index + 1;
          const Icon = step.icon;
          return <div key={step.key} className="min-w-0"><div className={`flex h-9 w-9 items-center justify-center rounded-xl border ${done ? 'border-emerald-400 bg-emerald-400 text-[#071610]' : 'border-slate-600 bg-slate-800 text-slate-400'}`}>{done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}</div><p className={`mt-2 text-[10px] font-bold leading-4 sm:text-xs ${active || done ? 'text-emerald-200' : 'text-slate-400'}`}>{index + 1}. {step.title}</p><p className="mt-1 hidden text-[10px] leading-4 text-slate-500 sm:block">{step.detail}</p></div>;
        })}
      </div>
      <div className="mt-6 grid gap-3 rounded-xl border border-white/10 bg-black/15 p-4 sm:grid-cols-3">
        <div><p className="text-[10px] text-slate-400">Buyer total</p><p className="mt-1 font-mono text-base font-bold text-white">{total}</p></div>
        <div><p className="text-[10px] text-slate-400">Platform fee</p><p className="mt-1 font-mono text-base font-bold text-white">{new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(order.platform_fee_amount / 100)}</p></div>
        <div><p className="text-[10px] text-slate-400">Provider payout</p><p className="mt-1 font-mono text-base font-bold text-emerald-300">{payout}</p></div>
      </div>
      {canRelease && <button type="button" disabled={isBusy} onClick={() => void runAction(onApproveRelease)} className="mt-5 w-full rounded-xl bg-emerald-400 px-4 py-3 text-sm font-extrabold text-[#071610] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50">{isBusy ? 'Processing payout…' : 'Approve & Release Payout'}</button>}
      {canStart && <button type="button" disabled={isBusy} onClick={() => void runAction(onStartWork)} className="mt-5 w-full rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-sm font-bold text-emerald-200 transition hover:bg-emerald-400/20 disabled:opacity-50">{isBusy ? 'Updating order…' : 'Start Work'}</button>}
      {canDeliver && <button type="button" disabled={isBusy} onClick={() => void runAction(onMarkDelivered)} className="mt-5 w-full rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-sm font-bold text-emerald-200 transition hover:bg-emerald-400/20 disabled:opacity-50">{isBusy ? 'Updating order…' : 'Mark Service Delivered'}</button>}
      {actionError && <p role="alert" className="mt-3 rounded-lg border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs text-rose-200">{actionError}</p>}
      {order.privateDetailsUnlocked && <div className="mt-5 rounded-xl border border-white/10 bg-black/15 p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">Private booking details</p><p className="mt-2 text-xs leading-5 text-slate-200">{order.booking_details.projectBrief}</p><p className="mt-2 text-[11px] text-slate-400">{order.booking_details.scheduledDate} · {order.booking_details.scheduledTime} · {order.booking_details.durationHours}h</p>{order.service_type === 'PHYSICAL' && order.booking_details.locationAddress && <p className="mt-1 text-[11px] text-slate-400">Location: {order.booking_details.locationAddress}</p>}</div>}
      {order.status === 'COMPLETED_RELEASED' && <p className="mt-5 flex items-center gap-2 text-sm font-semibold text-emerald-300"><BadgeCheck className="h-4 w-4" /> Provider transfer completed. Reference: {order.whop_transfer_id ?? 'confirmed'}</p>}
      <p className="mt-4 text-[10px] leading-4 text-slate-500">Payment confirmation means Whop reports the charge as successful. This tracker does not represent a segregated or regulated escrow account; payout depends on Whop transfer eligibility and availability.</p>
    </section>
  );
}
