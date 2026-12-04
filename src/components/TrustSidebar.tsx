import React from 'react';
import { BadgeCheck, CreditCard, LockKeyhole, ShieldCheck, Sparkles, Wallet } from 'lucide-react';

export function TrustSidebar() {
  return (
    <aside aria-labelledby="guildwork-guarantee-title" className="h-fit rounded-[26px] border border-emerald-500/30 bg-[linear-gradient(145deg,#0F292E,#131B2E)] p-5 shadow-2xl shadow-black/20 sm:p-6">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">
        <ShieldCheck className="h-4 w-4" /> Guildwork Guarantee
      </div>
      <h2 id="guildwork-guarantee-title" className="mt-3 text-xl font-extrabold leading-tight text-white">Payments powered by Whop.</h2>
      <p className="mt-2 text-xs leading-5 text-white/65">Whop confirms buyer payments. For eligible orders, Guildwork initiates the provider transfer only after the buyer approves the completed service.</p>

      <div className="mt-5 space-y-3">
        <div className="rounded-2xl border border-emerald-300/20 bg-black/15 p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white"><LockKeyhole className="h-4 w-4 text-emerald-300" /> Escrow-style hold &amp; release</div>
          <p className="mt-1.5 text-xs leading-5 text-white/60">Payment is received into Guildwork’s Whop platform account. The provider transfer waits for buyer approval. This is a delayed-transfer workflow, not a segregated or regulated escrow account; release is subject to Whop balance availability and terms.</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/15 p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white"><Wallet className="h-4 w-4 text-emerald-300" /> Supported payment methods</div>
          <p className="mt-2 text-xs leading-5 text-white/70">Whop displays eligible payment methods at checkout. Depending on the buyer’s country and transaction, these may include:</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {['Cards', 'Apple Pay', 'Google Pay', 'Bank transfer', 'Crypto', 'BNPL'].map((method) => (
              <span key={method} className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-white/80">{method}</span>
            ))}
          </div>
          <p className="mt-2 text-[10px] leading-4 text-white/45">Availability varies by country, currency, account and checkout configuration.</p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-emerald-300/25 bg-black/10 px-2 py-3 text-center">
          <BadgeCheck className="mx-auto h-5 w-5 text-emerald-300" />
          <p className="mt-2 text-[10px] font-bold leading-4 text-white">Identity verified</p>
          <p className="mt-1 text-[9px] leading-3 text-white/45">When provider status confirms</p>
        </div>
        <div className="rounded-xl border border-emerald-300/25 bg-black/10 px-2 py-3 text-center">
          <CreditCard className="mx-auto h-5 w-5 text-emerald-300" />
          <p className="mt-2 text-[10px] font-bold leading-4 text-white">Secure payments</p>
          <p className="mt-1 text-[9px] leading-3 text-white/45">Whop checkout</p>
        </div>
        <div className="rounded-xl border border-emerald-300/25 bg-black/10 px-2 py-3 text-center">
          <Sparkles className="mx-auto h-5 w-5 text-emerald-300" />
          <p className="mt-2 text-[10px] font-bold leading-4 text-white">Expert profiles</p>
          <p className="mt-1 text-[9px] leading-3 text-white/45">Skills &amp; work details</p>
        </div>
      </div>
    </aside>
  );
}
