import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import type { ServiceBooking } from '../utils/marketplace';

export function CeloPayoutQueue({ user, bookings, currentUserId }: {
  user: User | null;
  bookings: ServiceBooking[];
  currentUserId: string;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const pending = bookings.filter((booking) =>
    booking.providerOwnerId === currentUserId &&
    booking.paymentProvider === 'celo' &&
    booking.paymentStatus === 'paid' &&
    booking.payoutStatus !== 'paid' &&
    !booking.providerId.startsWith('seed_')
  );

  if (!pending.length) return null;

  const retry = async (bookingId: string) => {
    if (!user) return;
    setBusyId(bookingId);
    setMessage('');
    try {
      const token = await user.getIdToken();
      const response = await fetch('/api/celo/payout/retry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ bookingId }),
      });
      const result = await response.json().catch(() => ({})) as { status?: string; error?: string; txHash?: string };
      if (!response.ok) throw new Error(result.error || 'Celo payout could not be retried.');
      setMessage(result.status === 'confirmed'
        ? 'Celo payout confirmed on-chain.'
        : result.status === 'manual_review'
          ? 'Payout requires manual transaction reconciliation. No duplicate transfer was attempted.'
          : 'Payout status: ' + (result.status || 'processing'));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Payout retry failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#151C2C] p-5">
      <h3 className="font-semibold text-white">Celo payouts awaiting settlement</h3>
      <p className="mt-1 text-xs text-slate-400">These service payments have been verified on Celo. Link your verified payout wallet above, then retry any payout that was waiting for wallet setup.</p>
      <div className="mt-4 space-y-3">
        {pending.map((booking) => (
          <div key={booking.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0F19] p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{booking.taskSummary}</p>
              <p className="mt-1 text-xs text-slate-400">{booking.celoPaymentSymbol || 'Stablecoin'} · {booking.payoutStatus || 'pending'}</p>
            </div>
            <button type="button" disabled={busyId === booking.id || booking.payoutStatus === 'manual_review' || booking.payoutStatus === 'paused'} onClick={() => void retry(booking.id)} className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 disabled:opacity-50">
              {busyId === booking.id ? 'Checking…' : booking.payoutStatus === 'manual_review' ? 'Needs review' : booking.payoutStatus === 'paused' ? 'Payout paused' : 'Retry payout'}
            </button>
          </div>
        ))}
      </div>
      {message && <p role="status" className="mt-3 text-xs text-slate-300">{message}</p>}
    </section>
  );
}
