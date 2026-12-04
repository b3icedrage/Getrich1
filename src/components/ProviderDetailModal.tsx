import React, { useState } from 'react';
import { X, Star, Calendar, ShieldCheck, Check, ExternalLink } from 'lucide-react';
import {
  calculateBookingPricing,
  formatCurrencyCents,
  formatServiceModeLabel,
  validateBookingInput,
  type BookingDeliveryMode,
  type ProviderProfile,
  type ServiceBooking,
  type WhopPlanId,
} from '../utils/marketplace';

interface ProviderDetailModalProps {
  provider: ProviderProfile | null;
  clientPlanId: WhopPlanId;
  clientId: string;
  clientName: string;
  onClose: () => void;
  onConfirmBooking: (booking: ServiceBooking) => Promise<void>;
}

const TIME_SLOTS = [
  '09:00 AM',
  '10:00 AM',
  '11:30 AM',
  '01:00 PM',
  '02:30 PM',
  '04:00 PM',
];

interface CheckoutSessionResponse {
  checkoutId: string;
  mode: 'live' | 'sandbox';
  checkoutUrl?: string;
  amountCents: number;
  subtotalCents: number;
  platformFeeCents: number;
  feeRatePercent: number;
}

export function ProviderDetailModal({
  provider,
  clientPlanId,
  clientId,
  clientName,
  onClose,
  onConfirmBooking,
}: ProviderDetailModalProps) {
  const defaultDelivery: BookingDeliveryMode =
    provider?.serviceMode === 'physical' ? 'physical' : 'online';

  const [deliveryMode, setDeliveryMode] = useState<BookingDeliveryMode>(defaultDelivery);
  const [scheduledDate, setScheduledDate] = useState('2026-12-10');
  const [timeSlot, setTimeSlot] = useState('10:00 AM');
  const [durationHours, setDurationHours] = useState(2);
  const [locationDetail, setLocationDetail] = useState('');
  const [taskSummary, setTaskSummary] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [checkoutSession, setCheckoutSession] = useState<CheckoutSessionResponse | null>(null);
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [imgError, setImgError] = useState(false);

  if (!provider) return null;

  const activeDeliveryMode: BookingDeliveryMode =
    provider.serviceMode === 'both'
      ? deliveryMode
      : provider.serviceMode === 'physical'
        ? 'physical'
        : 'online';

  const pricing = calculateBookingPricing(
    provider.hourlyRate,
    durationHours,
    clientPlanId
  );

  const initials = provider.fullName
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleStartCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateBookingInput({
      scheduledDate,
      timeSlot,
      durationHours,
      taskSummary,
      serviceMode: activeDeliveryMode,
      locationDetail,
    });

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch('/api/whop/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: provider.id,
          providerName: provider.fullName,
          hourlyRate: provider.hourlyRate,
          durationHours,
          clientPlanId,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'Failed to initialize Whop checkout');
      }
      const session = (await res.json()) as CheckoutSessionResponse;
      setCheckoutSession(session);
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : 'Unable to start checkout.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompletePayment = async () => {
    if (!checkoutSession) return;
    setConfirmingPayment(true);
    setErrors({});
    try {
      const confirmRes = await fetch(
        `/api/whop/checkout/${encodeURIComponent(checkoutSession.checkoutId)}/confirm`,
        { method: 'POST' }
      );
      if (!confirmRes.ok) {
        throw new Error('Could not verify Whop checkout payment');
      }

      const booking: ServiceBooking = {
        id: `bk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        clientId,
        clientName,
        providerId: provider.id,
        providerOwnerId: provider.ownerId,
        providerName: provider.fullName,
        serviceMode: activeDeliveryMode,
        scheduledDate,
        timeSlot,
        durationHours,
        taskSummary: taskSummary.trim(),
        locationDetail:
          activeDeliveryMode === 'physical'
            ? locationDetail.trim()
            : 'Video link shared upon confirmation',
        subtotalCents: checkoutSession.subtotalCents,
        platformFeeCents: checkoutSession.platformFeeCents,
        totalCents: checkoutSession.amountCents,
        whopCheckoutId: checkoutSession.checkoutId,
        paymentStatus: 'paid',
        status: 'confirmed',
        createdAtIso: new Date().toISOString(),
      };

      await onConfirmBooking(booking);
      onClose();
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : 'Payment confirmation failed.',
      });
    } finally {
      setConfirmingPayment(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="provider-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-[2px] overflow-y-auto"
    >
      <div className="bg-white border border-zinc-200 rounded-xl max-w-4xl w-full my-8 overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-medium text-zinc-500">
              {provider.category}
            </span>
            <span aria-hidden="true" className="text-zinc-300">·</span>
            <span className="text-xs text-zinc-500 truncate">
              {formatServiceModeLabel(provider.serviceMode)}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="p-2 text-zinc-500 hover:text-zinc-950 rounded-lg hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Provider Profile Detail */}
          <div className="lg:col-span-7 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-zinc-200 space-y-6">
            <div className="flex items-start gap-4">
              {provider.avatarUrl && !imgError ? (
                <img
                  src={provider.avatarUrl}
                  alt={provider.fullName}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-16 h-16 rounded-lg object-cover border border-zinc-200 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center shrink-0">
                  <span className="font-display text-base font-semibold text-zinc-700">
                    {initials}
                  </span>
                </div>
              )}
              <div>
                <h2
                  id="provider-detail-title"
                  className="text-2xl font-bold tracking-tight text-zinc-950"
                >
                  {provider.fullName}
                </h2>
                <p className="text-sm font-medium text-zinc-700 mt-0.5">
                  {provider.headline}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
                  <span className="inline-flex items-center gap-1 text-zinc-900 font-medium tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-zinc-900 text-zinc-900" />
                    {provider.rating.toFixed(1)} ({provider.completedBookings} completed)
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{provider.location}</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-100">
              <h3 className="text-xs font-semibold text-zinc-500 mb-2">
                About &amp; Scope
              </h3>
              <p className="text-sm text-zinc-700 leading-relaxed">
                {provider.bio}
              </p>
            </div>

            <div className="pt-4 border-t border-zinc-100">
              <h3 className="text-xs font-semibold text-zinc-500 mb-2.5">
                Core Skills
              </h3>
              <div className="flex flex-wrap gap-2">
                {provider.skills.map((skill) => (
                  <span
                    key={skill}
                    className="px-2.5 py-1 text-xs font-medium text-zinc-800 bg-zinc-100 border border-zinc-200 rounded-md"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-100 flex items-center gap-2 text-xs text-zinc-600">
              <Calendar className="w-4 h-4 text-zinc-400" />
              <span>Typical availability: {provider.availability}</span>
            </div>
          </div>

          {/* Right: Contiguous Booking & Whop Checkout Module */}
          <div className="lg:col-span-5 p-6 sm:p-8 bg-zinc-50/70">
            <div className="flex items-baseline justify-between mb-6 pb-4 border-b border-zinc-200">
              <div>
                <span className="text-xs text-zinc-500 block">Standard Rate</span>
                <span className="text-2xl font-bold font-mono tabular-nums text-zinc-950">
                  ${provider.hourlyRate}
                  <span className="text-sm font-normal text-zinc-500">/hr</span>
                </span>
              </div>
              <span className="text-xs font-medium text-zinc-600">
                Whop Checkout
              </span>
            </div>

            {errors.form && (
              <div
                role="alert"
                className="mb-4 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg"
              >
                {errors.form}
              </div>
            )}

            {checkoutSession ? (
              <div className="space-y-5">
                <div className="p-4 bg-white border border-zinc-200 rounded-lg space-y-3">
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span>Whop Checkout Session</span>
                    <span className="font-mono text-zinc-800">{checkoutSession.checkoutId}</span>
                  </div>
                  <div className="text-sm text-zinc-700 space-y-1.5 pt-2 border-t border-zinc-100">
                    <div className="flex justify-between">
                      <span>{durationHours}h × ${provider.hourlyRate}/hr</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrencyCents(checkoutSession.subtotalCents)}
                      </span>
                    </div>
                    <div className="flex justify-between text-zinc-500">
                      <span>Whop fee ({checkoutSession.feeRatePercent}%)</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrencyCents(checkoutSession.platformFeeCents)}
                      </span>
                    </div>
                    <div className="flex justify-between font-semibold text-zinc-950 pt-2 border-t border-zinc-100">
                      <span>Total due</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrencyCents(checkoutSession.amountCents)}
                      </span>
                    </div>
                  </div>
                </div>

                {checkoutSession.checkoutUrl?.startsWith('https://') && (
                  <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg space-y-2">
                    <p className="text-xs text-blue-900">
                      Live Whop checkout link ready. Complete payment on Whop, then confirm below.
                    </p>
                    <a
                      href={checkoutSession.checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-2"
                    >
                      <span>Open Whop Hosted Checkout</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}

                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleCompletePayment}
                    disabled={confirmingPayment}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {confirmingPayment
                        ? 'Verifying Whop Payment...'
                        : `Pay ${formatCurrencyCents(checkoutSession.amountCents)} via Whop`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckoutSession(null)}
                    className="w-full px-4 py-2 text-xs font-medium text-zinc-600 hover:text-zinc-950 cursor-pointer"
                  >
                    Edit Booking Details
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleStartCheckout} noValidate className="space-y-4">
                {provider.serviceMode === 'both' && (
                  <div>
                    <span className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Service Format
                    </span>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-zinc-200/70 rounded-lg">
                      {(['online', 'physical'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setDeliveryMode(mode)}
                          className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                            activeDeliveryMode === mode
                              ? 'bg-white text-zinc-950 shadow-sm'
                              : 'text-zinc-600 hover:text-zinc-950'
                          }`}
                        >
                          {mode === 'online' ? 'Online' : 'In-Person'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="booking-date"
                      className="block text-xs font-medium text-zinc-700 mb-1"
                    >
                      Date
                    </label>
                    <input
                      id="booking-date"
                      type="date"
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-950 font-mono"
                    />
                    {errors.scheduledDate && (
                      <p className="text-xs text-red-700 mt-1">{errors.scheduledDate}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="booking-slot"
                      className="block text-xs font-medium text-zinc-700 mb-1"
                    >
                      Time Slot
                    </label>
                    <select
                      id="booking-slot"
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-950"
                    >
                      {TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="booking-duration"
                    className="block text-xs font-medium text-zinc-700 mb-1"
                  >
                    Duration (hours)
                  </label>
                  <select
                    id="booking-duration"
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-950 font-mono tabular-nums"
                  >
                    {[1, 2, 3, 4, 6, 8].map((h) => (
                      <option key={h} value={h}>
                        {h} {h === 1 ? 'hour' : 'hours'}
                      </option>
                    ))}
                  </select>
                </div>

                {activeDeliveryMode === 'physical' && (
                  <div>
                    <label
                      htmlFor="booking-location"
                      className="block text-xs font-medium text-zinc-700 mb-1"
                    >
                      On-Site Address / Neighborhood
                    </label>
                    <input
                      id="booking-location"
                      type="text"
                      value={locationDetail}
                      onChange={(e) => setLocationDetail(e.target.value)}
                      placeholder="e.g., 412 Congress Ave, Austin, TX"
                      className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-950"
                    />
                    {errors.locationDetail && (
                      <p className="text-xs text-red-700 mt-1">{errors.locationDetail}</p>
                    )}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="booking-summary"
                    className="block text-xs font-medium text-zinc-700 mb-1"
                  >
                    Task Scope &amp; Deliverables
                  </label>
                  <textarea
                    id="booking-summary"
                    rows={3}
                    value={taskSummary}
                    onChange={(e) => setTaskSummary(e.target.value)}
                    placeholder="Briefly describe what you need completed..."
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-950"
                  />
                  {errors.taskSummary && (
                    <p className="text-xs text-red-700 mt-1">{errors.taskSummary}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-zinc-200 space-y-1.5 text-xs">
                  <div className="flex justify-between text-zinc-600">
                    <span>
                      Subtotal ({durationHours}h × ${provider.hourlyRate})
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatCurrencyCents(pricing.subtotalCents)}
                    </span>
                  </div>
                  <div className="flex justify-between text-zinc-500">
                    <span>
                      Whop fee ({pricing.feeRatePercent}% · {clientPlanId} plan)
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatCurrencyCents(pricing.platformFeeCents)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-sm text-zinc-950 pt-1.5 border-t border-zinc-200">
                    <span>Estimated Total</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrencyCents(pricing.totalCents)}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full px-4 py-3 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? 'Preparing Whop Checkout...' : 'Continue to Whop Checkout'}
                </button>

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Protected by Whop payment processing</span>
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
