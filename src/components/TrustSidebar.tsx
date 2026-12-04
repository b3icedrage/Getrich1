import React from 'react';
import { BadgeCheck, CreditCard, LockKeyhole, ShieldCheck, Sparkles, Wallet } from 'lucide-react';

export function TrustSidebar() {
  return (
    <aside aria-labelledby="guildwork-guarantee-title" className="h-fit rounded-[26px] border border-emerald-500/30 bg-[linear-gradient(145deg,#0F292E,#131B2E)] p-5 shadow-2xl shadow-black/20 sm:p-6">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">
        <ShieldCheck className="h-4 w-4" /> Guildwork trust
      </div>
      <h2 id="guildwork-guarantee-title" className="mt-3 text-xl font-extrabold leading-tight text-white">Book with more confidence.</h2>
      <p className="mt-2 text-xs leading-5 text-white/65">Checkout and payment status are handled through Whop. Always review the checkout terms and the provider’s agreed scope before paying.</p>

      <div className="mt-5 space-y-3">
        <div className="rounded-2xl border border-emerald-300/20 bg-black/15 p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white"><LockKeyhole className="h-4 w-4 text-emerald-300" /> Payment confirmation</div>
          <p className="mt-1.5 text-xs leading-5 text-white/60">Guildwork verifies successful Whop payments. Buyer approval can trigger a provider transfer where the Whop subaccount is transfer-enabled; this is not a segregated escrow account.</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/15 p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white"><Wallet className="h-4 w-4 text-emerald-300" /> Payment methods</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-white/80">Cards (where available)</span>
            <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-white/80">M-Pesa (if shown)*</span>
            <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-white/80">Bank transfer (if shown)*</span>
          </div>
          <p className="mt-2 text-[10px] leading-4 text-white/50">Whop determines the payment options shown for each buyer and country. Do not assume every method is available.</p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-emerald-300/25 bg-black/10 px-2 py-3 text-center">
          <BadgeCheck className="mx-auto h-5 w-5 text-emerald-300" />
          <p className="mt-2 text-[10px] font-bold leading-4 text-white">Identity verified</p>
          <p className="mt-1 text-[9px] leading-3 text-white/45">When badge is shown</p>
        </div>
        <div className="rounded-xl border border-emerald-300/25 bg-black/10 px-2 py-3 text-center">
          <CreditCard className="mx-auto h-5 w-5 text-emerald-300" />
          <p className="mt-2 text-[10px] font-bold leading-4 text-white">Secure payments</p>
          <p className="mt-1 text-[9px] leading-3 text-white/45">Whop checkout</p>
        </div>
        <div className="rounded-xl border border-emerald-300/25 bg-black/10 px-2 py-3 text-center">
          <Sparkles className="mx-auto h-5 w-5 text-emerald-300" />
          <p className="mt-2 text-[10px] font-bold leading-4 text-white">Expert profiles</p>
          <p className="mt-1 text-[9px] leading-3 text-white/45">Review skills & work</p>
        </div>
      </div>
    </aside>
  );
}
