import React, { useState } from 'react';
import { auth } from '../firebase';
import { Check, ShieldCheck, RefreshCw, ExternalLink } from 'lucide-react';
import {
  SUBSCRIPTION_PLANS,
  formatCurrencyCents,
  type SubscriptionStatus,
  type WhopPlanId,
  type WhopSubscription,
} from '../utils/marketplace';

interface SubscriptionsViewProps {
  subscription: WhopSubscription;
  whopLiveConfigured: boolean;
  onActivatePlan: (params: {
    planId: WhopPlanId;
    whopMembershipId: string;
    whopCheckoutId: string;
  }) => Promise<void>;
  onUpdateMembershipStatus: (nextStatus: SubscriptionStatus) => Promise<void>;
}

interface PendingSubCheckout {
  planId: WhopPlanId;
  checkoutId: string;
  membershipId: string;
  amountCents: number;
  checkoutUrl?: string;
}

export function SubscriptionsView({
  subscription,
  whopLiveConfigured,
  onActivatePlan,
  onUpdateMembershipStatus,
}: SubscriptionsViewProps) {
  const [pendingCheckout, setPendingCheckout] = useState<PendingSubCheckout | null>(null);
  const [busyPlan, setBusyPlan] = useState<WhopPlanId | null>(null);
  const [managingAction, setManagingAction] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentPlan = SUBSCRIPTION_PLANS[subscription.planId];

  const handleSelectPlan = async (planId: WhopPlanId) => {
    setError(null);
    setBusyPlan(planId);
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error('Sign in before upgrading your membership.');
      const idToken = await currentUser.getIdToken();
      const res = await fetch('/api/whop/subscriptions/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
        body: JSON.stringify({ planId }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? 'Failed to start Whop subscription checkout');
      }
      const session = (await res.json()) as {
        checkoutId: string;
        membershipId?: string;
        amountCents: number;
        status: string;
        checkoutUrl?: string;
      };

      // Starter is a free tier, so activate it without sending the user
      // through a paid checkout. Paid tiers must go straight to Whop's
      // hosted checkout page as soon as the session has been created.
      if (planId === 'starter' && session.status === 'paid') {
        await onActivatePlan({
          planId,
          whopMembershipId: session.membershipId ?? session.checkoutId,
          whopCheckoutId: session.checkoutId,
        });
        return;
      }

      if (!session.checkoutUrl || !session.checkoutUrl.startsWith('https://')) {
        throw new Error('Whop did not return a secure checkout URL. Please try again.');
      }

      window.location.assign(session.checkoutUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Subscription error');
    } finally {
      setBusyPlan(null);
    }
  };

  const handleConfirmPendingCheckout = async () => {
    if (!pendingCheckout) return;
    setError(null);
    setBusyPlan(pendingCheckout.planId);
    try {
      const confirmRes = await fetch(
        `/api/whop/checkout/${encodeURIComponent(pendingCheckout.checkoutId)}/confirm`,
        { method: 'POST' }
      );
      if (!confirmRes.ok) {
        throw new Error('Failed to confirm Whop subscription payment');
      }
      await onActivatePlan({
        planId: pendingCheckout.planId,
        whopMembershipId: pendingCheckout.membershipId,
        whopCheckoutId: pendingCheckout.checkoutId,
      });
      setPendingCheckout(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to activate membership');
    } finally {
      setBusyPlan(null);
    }
  };

  const handleMembershipAction = async (action: 'pause' | 'resume' | 'cancel') => {
    setError(null);
    setManagingAction(true);
    try {
      const res = await fetch(
        `/api/whop/subscriptions/${encodeURIComponent(subscription.whopMembershipId)}/action`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action }),
        }
      );
      if (!res.ok) {
        throw new Error('Could not update Whop membership state');
      }
      const data = (await res.json()) as { status: SubscriptionStatus };
      await onUpdateMembershipStatus(data.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update membership');
    } finally {
      setManagingAction(false);
    }
  };

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10 space-y-10">
      <div className="border-b border-zinc-200 pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-950">
            Whop Subscriptions &amp; Billing
          </h1>
          <p className="text-sm text-zinc-600 mt-1 max-w-2xl">
            Manage your Whop membership tier to reduce booking fees, unlock priority directory placement, and verify payouts.
          </p>
        </div>
        <div className="text-xs text-zinc-500">
          Billing mode:{' '}
          <span className="font-medium text-zinc-900">
            {whopLiveConfigured ? 'Whop Live API' : 'Whop Sandbox Preview'}
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* Active Membership Overview */}
      <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span>Active Whop Membership</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-zinc-800">{subscription.whopMembershipId}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-semibold capitalize ${
                subscription.status === 'active'
                  ? 'text-emerald-700'
                  : subscription.status === 'paused'
                    ? 'text-amber-700'
                    : 'text-red-700'
              }`}
            >
              Status: {subscription.status}
            </span>
          </div>

          <h2 className="text-2xl font-bold text-zinc-950">
            {currentPlan.name}{' '}
            <span className="text-base font-normal font-mono tabular-nums text-zinc-500">
              ({formatCurrencyCents(subscription.monthlyPriceCents)}/mo)
            </span>
          </h2>

          <p className="text-sm text-zinc-600">
            Current booking fee rate:{' '}
            <span className="font-mono font-semibold tabular-nums text-zinc-950">
              {currentPlan.bookingFeePercent}%
            </span>
            <span aria-hidden="true"> · </span>
            Next renewal: <span className="font-mono">{subscription.currentPeriodEnd}</span>
          </p>
        </div>

        {subscription.planId !== 'starter' && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {subscription.status === 'active' && (
              <button
                type="button"
                disabled={managingAction}
                onClick={() => handleMembershipAction('pause')}
                className="px-4 py-2 text-xs font-medium text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-lg hover:bg-zinc-200 disabled:opacity-50 cursor-pointer"
              >
                Pause Membership
              </button>
            )}
            {subscription.status !== 'active' && (
              <button
                type="button"
                disabled={managingAction}
                onClick={() => handleMembershipAction('resume')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Resume Membership</span>
              </button>
            )}
            {subscription.status !== 'cancelled' && (
              <button
                type="button"
                disabled={managingAction}
                onClick={() => handleMembershipAction('cancel')}
                className="px-4 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 cursor-pointer"
              >
                Cancel Subscription
              </button>
            )}
          </div>
        )}
      </div>

      {/* Pending Whop Subscription Checkout Confirmation */}
      {pendingCheckout && (
        <div
          role="region"
          aria-label="Confirm Whop Subscription"
          className="bg-blue-50/70 border border-blue-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-blue-800">
              Whop Checkout Ready · {pendingCheckout.checkoutId}
            </p>
            <h3 className="text-lg font-semibold text-zinc-950 mt-0.5">
              Complete upgrade to {SUBSCRIPTION_PLANS[pendingCheckout.planId].name} (
              {formatCurrencyCents(pendingCheckout.amountCents)}/mo)
            </h3>
            {pendingCheckout.checkoutUrl?.startsWith('https://') && (
              <a
                href={pendingCheckout.checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-2"
              >
                <span>Open Whop Hosted Checkout</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setPendingCheckout(null)}
              className="px-3.5 py-2 text-xs font-medium text-zinc-700 hover:text-zinc-950 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyPlan !== null}
              onClick={handleConfirmPendingCheckout}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Confirm &amp; Activate Membership</span>
            </button>
          </div>
        </div>
      )}

      {/* Tier Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {(['starter', 'pro', 'studio'] as const).map((planId) => {
          const plan = SUBSCRIPTION_PLANS[planId];
          const isCurrent =
            subscription.planId === planId && subscription.status === 'active';

          return (
            <div
              key={planId}
              className={`bg-white rounded-xl p-6 sm:p-7 flex flex-col justify-between border ${
                planId === 'pro' ? 'border-blue-700' : 'border-zinc-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold text-zinc-950">
                    {plan.name}
                  </h3>
                  {isCurrent && (
                    <span className="text-xs font-semibold text-blue-700">
                      Current Plan
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 mt-1">{plan.audience}</p>

                <div className="mt-5 pb-5 border-b border-zinc-100">
                  <span className="text-3xl font-bold font-mono tabular-nums text-zinc-950">
                    {formatCurrencyCents(plan.monthlyPriceCents)}
                  </span>
                  <span className="text-xs text-zinc-500"> / month</span>
                </div>

                <ul className="mt-5 space-y-3">
                  {plan.limitsSummary.map((line) => (
                    <li
                      key={line}
                      className="flex items-start gap-2.5 text-xs text-zinc-700 leading-relaxed"
                    >
                      <Check className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8">
                <button
                  type="button"
                  disabled={isCurrent || busyPlan === planId}
                  onClick={() => handleSelectPlan(planId)}
                  className={`w-full px-4 py-2.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-zinc-100 text-zinc-500 cursor-default'
                      : planId === 'pro'
                        ? 'bg-blue-700 text-white hover:bg-blue-800'
                        : 'bg-zinc-950 text-white hover:bg-zinc-800'
                  }`}
                >
                  {isCurrent
                    ? 'Active Plan'
                    : busyPlan === planId
                      ? 'Starting Whop Checkout...'
                      : plan.monthlyPriceCents === 0
                        ? 'Switch to Starter'
                        : `Subscribe via Whop (${formatCurrencyCents(plan.monthlyPriceCents)}/mo)`}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
