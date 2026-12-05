import React, { useEffect, useMemo, useState } from 'react';
import { loadWhopElements } from '@whop/embedded-components-vanilla-js';
import { Elements, PayoutsSession, VerifyElement, AddPayoutMethodElement } from '@whop/embedded-components-react-js';
import type { User } from 'firebase/auth';

function SellerPayoutEmbed({ companyId, user, onRefresh }: { companyId: string; user: User; onRefresh: () => Promise<void> }) {
  const elements = useMemo(() => loadWhopElements({
    environment: import.meta.env.VITE_WHOP_ENVIRONMENT === 'production' ? 'production' : 'sandbox',
  }), []);
  const getToken = async () => {
    const idToken = await user.getIdToken();
    const response = await fetch('/api/whop/seller/token', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + idToken },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.token) throw new Error(data.error || 'Could not open Whop payout session.');
    return data.token as string;
  };
  return (
    <Elements elements={elements}>
      <PayoutsSession token={getToken} companyId={companyId} redirectUrl={window.location.origin + '/?tab=payouts'}>
        <div className="space-y-4">
          <div className="rounded-lg border border-zinc-200 p-4">
            <h3 className="text-sm font-semibold text-zinc-900">Identity verification</h3>
            <p className="mb-3 mt-1 text-xs text-zinc-600">Whop securely collects and reviews the seller's identity information.</p>
            <VerifyElement options={{ includeControls: true, onVerificationSubmitted: async () => { await onRefresh(); } }} />
          </div>
          <div className="rounded-lg border border-zinc-200 p-4">
            <h3 className="text-sm font-semibold text-zinc-900">Payout method</h3>
            <p className="mb-3 mt-1 text-xs text-zinc-600">Add the bank or other payout method Whop makes available for your country.</p>
            <AddPayoutMethodElement />
          </div>
        </div>
      </PayoutsSession>
    </Elements>
  );
}

export function SellerPayoutsView({ user }: { user: User | null }) {
  const [country, setCountry] = useState('KE');
  const [companyId, setCompanyId] = useState('');
  const [status, setStatus] = useState('not_started');
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const authorizedFetch = async (path: string, body?: unknown) => {
    if (!user) throw new Error('Sign in to set up seller payouts.');
    const token = await user.getIdToken();
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Whop request failed.');
    return data;
  };

  const setup = async () => {
    setBusy(true); setError('');
    try {
      const data = await authorizedFetch('/api/whop/seller/onboard', { country });
      setCompanyId(String(data.companyId));
      await syncStatus(String(data.companyId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not connect Whop.');
    } finally { setBusy(false); }
  };

  const syncStatus = async (_companyId?: string) => {
    const data = await authorizedFetch('/api/whop/seller/status');
    setCompanyId(String(data.companyId || _companyId || ''));
    setStatus(String(data.status || 'not_started'));
    setVerified(Boolean(data.verified));
  };

  useEffect(() => {
    if (!user) return;
    let active = true;
    void (async () => {
      try {
        await syncStatus();
      } catch (e) {
        const message = e instanceof Error ? e.message : 'Could not load payout status.';
        if (active && !message.toLowerCase().includes('no connected seller account')) setError(message);
      }
    })();
    return () => { active = false; };
  }, [user?.uid]);

  return (
    <section className="mx-auto max-w-[900px] space-y-6 px-6 py-10">
      <div className="border-b border-zinc-200 pb-5">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-950">Seller payouts</h1>
        <p className="mt-1 text-sm text-zinc-600">Connect a Whop seller account, complete identity checks and add a withdrawal method.</p>
      </div>
      {!user ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">Sign in to connect a seller payout account.</div>
      ) : !companyId ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <label className="block text-xs font-medium text-zinc-700">Seller's country</label>
          <select value={country} onChange={(e) => setCountry(e.target.value)} className="mt-2 w-full max-w-xs rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm">
            <option value="KE">Kenya</option>
            <option value="US">United States</option>
            <option value="GB">United Kingdom</option>
            <option value="NG">Nigeria</option>
            <option value="UG">Uganda</option>
            <option value="TZ">Tanzania</option>
            <option value="ZA">South Africa</option>
            <option value="IN">India</option>
            <option value="PH">Philippines</option>
          </select>
          <button type="button" onClick={() => void setup()} disabled={busy} className="mt-4 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? 'Connecting...' : 'Connect Whop payouts'}
          </button>
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-zinc-500">Connected Whop account</p>
                <p className="font-mono text-sm text-zinc-900">{companyId}</p>
                <p className="mt-1 text-xs text-zinc-600">Verification: {status}</p>
              </div>
              <button type="button" onClick={() => void syncStatus()} disabled={busy} className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-semibold text-zinc-700 disabled:opacity-50">
                Refresh verification
              </button>
            </div>
            {verified && <p className="mt-3 text-xs font-semibold text-emerald-700">Whop identity verification is approved.</p>}
          </div>
          <SellerPayoutEmbed companyId={companyId} user={user} onRefresh={syncStatus} />
        </>
      )}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <p className="text-xs leading-5 text-zinc-500">After buyer payment is verified, Getrich1 transfers the seller's share to this connected Whop account. The seller can then withdraw using the payout method enabled by Whop. Availability and approval depend on Whop's verification and country rules.</p>
    </section>
  );
}
