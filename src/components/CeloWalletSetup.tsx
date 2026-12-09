import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { BadgeCheck, LoaderCircle, Wallet } from 'lucide-react';
import { sendMiniPayStablecoin } from '../lib/minipay';

declare global {
  interface Window {
    ethereum?: {
      isMiniPay?: boolean;
      request: (args: { method: string; params?: unknown[] }) => Promise<any>;
    };
  }
}

export function CeloWalletSetup({ user }: { user: User | null }) {
  const [linked, setLinked] = useState(false);
  const [phoneLinked, setPhoneLinked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    void user.getIdToken().then((token) =>
      fetch('/api/celo/wallet/status', { headers: { Authorization: 'Bearer ' + token } })
    ).then((response) => response.ok ? response.json() : null).then((data) => {
      if (active && data) {
        setLinked(data.linked === true);
        setPhoneLinked(data.phoneLinked === true);
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, [user]);

  const linkWallet = async () => {
    if (!user) {
      setMessage('Sign in before linking a payout wallet.');
      return;
    }
    if (!window.ethereum) {
      setMessage('Open Oryveka in MiniPay or connect an injected Celo wallet.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' }) as string[];
      const address = accounts?.[0];
      if (!address) throw new Error('No wallet account was returned.');
      const token = await user.getIdToken();
      const challengeResponse = await fetch('/api/celo/wallet/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ address }),
      });
      const challenge = await challengeResponse.json().catch(() => ({})) as { chainId?: number; tokenAddress?: `0x${string}`; feeCurrency?: `0x${string}` | null; treasuryAddress?: `0x${string}`; amountBaseUnits?: string; error?: string };
      if (!challengeResponse.ok || !challenge.chainId || !challenge.tokenAddress || !challenge.treasuryAddress) throw new Error(challenge.error || 'Could not create wallet verification request.');

      const txHash = await sendMiniPayStablecoin({
        chainId: challenge.chainId,
        tokenAddress: challenge.tokenAddress,
        feeCurrency: challenge.feeCurrency,
        recipient: challenge.treasuryAddress,
        amountBaseUnits: challenge.amountBaseUnits || '0',
        requireMiniPay: false,
        expectedAccount: address as `0x${string}`,
      });

      const linkResponse = await fetch('/api/celo/wallet/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ address, txHash }),
      });
      const result = await linkResponse.json().catch(() => ({})) as { linked?: boolean; error?: string };
      if (!linkResponse.ok || !result.linked) throw new Error(result.error || 'Wallet ownership verification failed.');
      setLinked(true);
      setMessage('Your Celo payout wallet is verified. Future eligible service earnings can be paid automatically.');
    } catch (error) {
      const code = (error as { code?: number })?.code;
      setMessage(code === 4001 ? 'You cancelled wallet verification.' : error instanceof Error ? error.message : 'Wallet linking failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.05] p-5">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-emerald-400/10 p-2 text-emerald-300"><Wallet className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-white">Celo stablecoin payouts</h3>
          <p className="mt-1 text-xs leading-5 text-slate-400">Link a wallet you control to receive eligible Oryveka service earnings in USDC, USDT or cUSD on Celo. Your wallet address is stored privately and is not shown publicly.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className={linked ? 'inline-flex items-center gap-1 rounded-full bg-emerald-400/10 px-2.5 py-1 text-emerald-300' : 'rounded-full bg-amber-400/10 px-2.5 py-1 text-amber-300'}>
              {linked ? <><BadgeCheck className="h-3.5 w-3.5" /> Wallet verified</> : 'Wallet not linked'}
            </span>
            <span className={phoneLinked ? 'rounded-full bg-emerald-400/10 px-2.5 py-1 text-emerald-300' : 'rounded-full bg-slate-700 px-2.5 py-1 text-slate-400'}>
              {phoneLinked ? 'Verified phone on Firebase' : 'Phone not verified in Firebase'}
            </span>
          </div>
          <button type="button" disabled={busy || linked} onClick={() => void linkWallet()} className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50">
            {busy ? <><LoaderCircle className="h-4 w-4 animate-spin" /> Verifying wallet…</> : linked ? 'Wallet linked' : 'Connect & verify payout wallet'}
          </button>
          {message && <p role="status" className="mt-3 text-xs leading-5 text-slate-300">{message}</p>}
          <p className="mt-3 text-[11px] leading-5 text-slate-500">A seller wallet must be verified before an automatic payout can be sent. Wallet verification uses a zero-value stablecoin transfer; you only pay the network fee, not a payment amount.</p>
        </div>
      </div>
    </section>
  );
}
