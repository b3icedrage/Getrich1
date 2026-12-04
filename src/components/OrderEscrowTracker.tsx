import React, { useState } from 'react';
import { Check, Clock3, LockKeyhole, PackageCheck, Play, ShieldCheck, Wallet } from 'lucide-react';
import type { MarketplaceOrder, OrderStatus } from '../utils/orders';
import { OrderChat } from './OrderChat';

export type EscrowOrderStatus = OrderStatus;
export type EscrowOrder = MarketplaceOrder;

interface OrderEscrowTrackerProps {
  order: EscrowOrder;
  currentUserId: string;
  onStartWork?: (orderId: string) => Promise<void>;
  onMarkDelivered?: (orderId: string) => Promise<void>;
  onReleasePayout?: (orderId: string) => Promise<void>;
}

const steps = [
  { status: 'FUNDS_HELD', title: 'Payment received', description: 'Whop payment verified', icon: Wallet },
  { status: 'IN_PROGRESS', title: 'Work in progress', description: 'Provider is working on your service', icon: Play },
  { status: 'DELIVERED', title: 'Marked delivered', description: 'Ready for buyer review', icon: PackageCheck },
  { status: 'COMPLETED_RELEASED', title: 'Funds released', description: 'Provider transfer confirmed', icon: Check },
] as const;

const statusIndex = (status: EscrowOrderStatus) => {
  if (status === 'FUNDS_HELD') return 0;
  if (status === 'IN_PROGRESS') return 1;
  if (status === 'DELIVERED') return 2;
  if (status === 'COMPLETED_RELEASED') return 3;
  return -1;
};

export function OrderEscrowTracker({
  order,
  currentUserId,
  onStartWork,
  onMarkDelivered,
  onReleasePayout,
}: OrderEscrowTrackerProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isBuyer = currentUserId === order.buyer_id;
  const isProvider = currentUserId === order.provider_id;
  const currentStep = statusIndex(order.status);
  const formatMoney = (value: number) => new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: order.currency.toUpperCase(),
  }).format(value);

  const run = async (action?: (id: string) => Promise<void>) => {
    if (!action) return;
    setBusy(true);
    setError('');
    try { await action(order.id); }
    catch (err) { setError(err instanceof Error ? err.message : 'The order could not be updated.'); }
    finally { setBusy(false); }
  };

  return (
    <section className="rounded-3xl border border-slate-700/80 bg-[#131B2E] p-5 text-slate-100 shadow-xl shadow-black/20 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-300"><ShieldCheck className="h-4 w-4" /> Guildwork order protection</p>
          <h2 className="mt-2 text-xl font-extrabold text-white">Order payment &amp; delivery</h2>
          <p className="mt-1 text-xs text-slate-400">Order #{order.id.slice(0, 12)} · {order.service_type === 'PHYSICAL' ? 'In-person service' : 'Online service'}</p>
        </div>
        <span className={`rounded-full border px-3 py-1.5 text-[10px] font-bold tracking-wide ${order.status === 'COMPLETED_RELEASED' ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' : order.status === 'DISPUTED' ? 'border-rose-400/30 bg-rose-400/10 text-rose-300' : 'border-slate-600 bg-slate-800 text-slate-200'}`}>{order.status.replaceAll('_', ' ')}</span>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Buyer total</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-white">{formatMoney(order.total_amount)}</p>
          <p className="mt-2 text-[11px] text-slate-500">Includes platform fee of {formatMoney(order.platform_fee_amount)}</p>
        </div>
        <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300/70">Provider payout on approval</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-emerald-300">{formatMoney(order.provider_payout_amount)}</p>
          <p className="mt-2 text-[11px] text-slate-500">Transfer is sent only after buyer approval</p>
        </div>
      </div>

      {order.status !== 'PENDING_PAYMENT' && (
        <div className="mt-5 rounded-2xl border border-slate-700 bg-slate-900/40 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">Private booking details</h3>
          <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-200">{order.booking_details.project_brief}</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-slate-400">
            <span>Scheduled: {order.booking_details.scheduled_date} · {order.booking_details.time_slot}</span>
            <span>Duration: {order.booking_details.duration_hours} hour(s)</span>
            {order.service_type === 'PHYSICAL' && order.booking_details.address && <span>Location: {order.booking_details.address}</span>}
          </div>
        </div>
      )}

      <ol className="mt-8 space-y-5 sm:flex sm:items-start sm:space-y-0">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const done = currentStep >= index && currentStep >= 0;
          const active = currentStep === index;
          return (
            <li key={step.status} className="relative flex flex-1 items-start gap-3 sm:flex-col sm:items-center sm:text-center">
              {index < steps.length - 1 && <span aria-hidden="true" className={`absolute left-[15px] top-8 h-[calc(100%+4px)] w-px sm:left-[calc(50%+22px)] sm:top-4 sm:h-px sm:w-[calc(100%-44px)] ${currentStep > index ? 'bg-emerald-400/70' : 'bg-slate-700'}`} />}
              <span className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${done ? 'border-emerald-400 bg-emerald-400 text-slate-950' : active ? 'border-emerald-300 bg-emerald-300/10 text-emerald-300' : 'border-slate-600 bg-slate-900 text-slate-500'}`}>
                {done && !active ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </span>
              <div className="pb-1 sm:mt-3">
                <p className={`text-xs font-bold ${active || done ? 'text-white' : 'text-slate-500'}`}>{index + 1}. {step.title}</p>
                <p className="mt-1 text-[10px] leading-4 text-slate-500">{step.description}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-7 rounded-2xl border border-amber-300/20 bg-amber-300/5 p-3.5">
        <p className="flex items-start gap-2 text-[11px] leading-5 text-amber-100/75"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" /> This is an escrow-style delayed-transfer workflow, not a segregated or regulated escrow account. Payment is verified by Whop into Guildwork’s platform account; release depends on Whop balance availability and transfer approval.</p>
      </div>

      {order.status !== 'PENDING_PAYMENT' && (isBuyer || isProvider) && (
        <OrderChat orderId={order.id} currentUserId={currentUserId} />
      )}

      {error && <p role="alert" className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/10 p-3 text-xs text-rose-200">{error}</p>}
      <div className="mt-5 flex flex-wrap gap-3">
        {isProvider && order.status === 'FUNDS_HELD' && onStartWork && (
          <button type="button" disabled={busy} onClick={() => void run(onStartWork)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-xs font-bold text-emerald-200 transition hover:bg-emerald-400/20 disabled:opacity-50"><Play className="h-4 w-4" /> {busy ? 'Updating…' : 'Start Work'}</button>
        )}
        {isProvider && ['FUNDS_HELD', 'IN_PROGRESS'].includes(order.status) && onMarkDelivered && (
          <button type="button" disabled={busy} onClick={() => void run(onMarkDelivered)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-xs font-bold text-emerald-200 transition hover:bg-emerald-400/20 disabled:opacity-50"><PackageCheck className="h-4 w-4" /> {busy ? 'Updating…' : 'Mark Service Delivered'}</button>
        )}
        {isBuyer && ['FUNDS_HELD', 'DELIVERED'].includes(order.status) && onReleasePayout && !['PROCESSING', 'SUCCEEDED', 'FAILED'].includes(String(order.payout_status ?? '')) && (
          <button type="button" disabled={busy} onClick={() => void run(onReleasePayout)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-300 disabled:opacity-50"><Check className="h-4 w-4" /> {busy ? 'Releasing payout…' : 'Approve & Release Payout'}</button>
        )}
        {order.payout_status === 'PROCESSING' && <p className="flex items-center gap-2 text-xs text-amber-200"><Clock3 className="h-4 w-4" /> Whop is processing the provider transfer. Guildwork will update this order when Whop confirms the result.</p>}
        {order.payout_status === 'FAILED' && order.status !== 'COMPLETED_RELEASED' && <p className="text-xs text-rose-200">Whop reported a transfer issue. The existing transfer must be resolved or retried in Whop; Guildwork will not create a duplicate payout.</p>}
        {order.status === 'COMPLETED_RELEASED' && <p className="flex items-center gap-2 text-xs font-semibold text-emerald-300"><Check className="h-4 w-4" /> Provider payout confirmed{order.whop_transfer_id ? ` · ${order.whop_transfer_id}` : ''}</p>}
        {order.status === 'PENDING_PAYMENT' && <p className="flex items-center gap-2 text-xs text-slate-400"><Clock3 className="h-4 w-4" /> Waiting for Whop to confirm payment. Private order details and chat remain locked.</p>}
        {order.status === 'DISPUTED' && <p className="text-xs font-semibold text-rose-300">This order is disputed. Payout release is disabled pending resolution.</p>}
      </div>
    </section>
  );
}
