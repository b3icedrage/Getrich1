import React from 'react';
import { BadgeCheck, CreditCard, Globe2, LockKeyhole, MapPinned, ShieldCheck, Sparkles } from 'lucide-react';
import { MarketplaceHero } from './MarketplaceHero';
import { ServiceCard } from './ServiceCard';
import {
  SERVICE_CATEGORIES,
  type DirectoryFilters,
  type ProviderProfile,
  type ServiceCategory,
} from '../utils/marketplace';

interface DirectoryViewProps {
  providers: ProviderProfile[];
  filteredProviders: ProviderProfile[];
  filters: DirectoryFilters;
  onFiltersChange: (next: DirectoryFilters) => void;
  onSelectProvider: (provider: ProviderProfile) => void;
  onBecomePro: () => void;
}

const DIGITAL_CATEGORIES: ServiceCategory[] = ['Engineering & Web', 'Design & Brand', 'Photography & Media', 'Operations & Finance'];
const LOCAL_CATEGORIES: ServiceCategory[] = ['Home & Trades', 'Coaching & Wellness'];

export function DirectoryView({
  providers,
  filteredProviders,
  filters,
  onFiltersChange,
  onSelectProvider,
  onBecomePro,
}: DirectoryViewProps) {
  const resetFilters = () => onFiltersChange({
    query: '',
    location: '',
    minRating: 0,
    serviceMode: 'all',
    category: 'All',
    maxRate: 500,
    sortBy: 'recommended',
  });

  const setCategory = (category: 'All' | ServiceCategory) => {
    onFiltersChange({ ...filters, category });
    document.getElementById('directory-catalog')?.scrollIntoView({ behavior: 'smooth' });
  };

  const hasActiveFilters = Boolean(
    filters.query.trim() ||
    (filters.location ?? '').trim() ||
    (filters.minRating ?? 0) > 0 ||
    filters.serviceMode !== 'all' ||
    filters.category !== 'All' ||
    filters.maxRate < 500
  );

  return (
    <div className="min-h-screen bg-guild-950 pb-16 text-white">
      <MarketplaceHero filters={filters} onFiltersChange={onFiltersChange} providerCount={providers.filter((provider) => provider.isActive).length} />

      <section aria-label="Explore service types" className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-16">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-400">Two ways to get it done</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">Find help that fits the job</h2>
          </div>
          <button type="button" onClick={() => setCategory('All')} className="text-sm font-semibold text-emerald-300 hover:text-emerald-200">Browse all services →</button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <button type="button" onClick={() => onFiltersChange({ ...filters, serviceMode: 'online', category: 'All' })} className={`group rounded-3xl border p-6 text-left transition-all hover:-translate-y-1 hover:shadow-xl ${filters.serviceMode === 'online' ? 'border-emerald-400/60 bg-emerald-400/10' : 'border-guild-700 bg-guild-900 hover:border-emerald-400/35'}`}>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10 text-emerald-300"><Globe2 className="h-5 w-5" /></span>
            <span className="mt-5 block text-lg font-bold text-white">Digital &amp; Remote</span>
            <span className="mt-2 block max-w-md text-sm leading-6 text-guild-400">Hire designers, developers, marketers, consultants and other specialists who can work from anywhere.</span>
            <span className="mt-5 block text-xs font-bold text-emerald-300">Explore remote services →</span>
            <span className="mt-5 flex flex-wrap gap-2">{DIGITAL_CATEGORIES.map((category) => <span key={category} onClick={(event) => { event.stopPropagation(); setCategory(category); }} className="rounded-full border border-guild-700 bg-guild-950/80 px-2.5 py-1 text-[11px] text-guild-400">{category}</span>)}</span>
          </button>
          <button type="button" onClick={() => onFiltersChange({ ...filters, serviceMode: 'physical', category: 'All' })} className={`group rounded-3xl border p-6 text-left transition-all hover:-translate-y-1 hover:shadow-xl ${filters.serviceMode === 'physical' ? 'border-emerald-400/60 bg-emerald-400/10' : 'border-guild-700 bg-guild-900 hover:border-emerald-400/35'}`}>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10 text-emerald-300"><MapPinned className="h-5 w-5" /></span>
            <span className="mt-5 block text-lg font-bold text-white">In-Person &amp; Local</span>
            <span className="mt-2 block max-w-md text-sm leading-6 text-guild-400">Find tradespeople, home services, coaches and local professionals who can come to you.</span>
            <span className="mt-5 block text-xs font-bold text-emerald-300">Explore local services →</span>
            <span className="mt-5 flex flex-wrap gap-2">{LOCAL_CATEGORIES.map((category) => <span key={category} onClick={(event) => { event.stopPropagation(); setCategory(category); }} className="rounded-full border border-guild-700 bg-guild-950/80 px-2.5 py-1 text-[11px] text-guild-400">{category}</span>)}</span>
          </button>
        </div>
      </section>

      <section id="directory-catalog" aria-labelledby="directory-heading" className="mx-auto max-w-[1240px] scroll-mt-24 px-5 sm:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-400">Guildwork directory</p>
            <h2 id="directory-heading" className="mt-2 text-2xl font-bold tracking-tight text-white">Browse available professionals</h2>
          </div>
          <p className="text-xs text-guild-400">{filteredProviders.length} matching {filteredProviders.length === 1 ? 'provider' : 'providers'}</p>
        </div>

        <div className="mb-7 rounded-3xl border border-guild-700 bg-guild-900 p-4 sm:p-5">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setCategory('All')} className={`rounded-full px-3.5 py-2 text-xs font-bold ${filters.category === 'All' ? 'bg-emerald-400 text-guild-950' : 'border border-guild-700 bg-guild-950 text-guild-400 hover:text-white'}`}>All categories</button>
            {SERVICE_CATEGORIES.map((category) => <button key={category} type="button" onClick={() => setCategory(category)} className={`rounded-full px-3.5 py-2 text-xs font-semibold ${filters.category === category ? 'bg-emerald-400 text-guild-950' : 'border border-guild-700 bg-guild-950 text-guild-400 hover:text-white'}`}>{category}</button>)}
          </div>
          <div className="mt-4 grid gap-3 border-t border-guild-700 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-semibold text-guild-400">Delivery
              <select value={filters.serviceMode} onChange={(event) => onFiltersChange({ ...filters, serviceMode: event.target.value as DirectoryFilters['serviceMode'] })} className="mt-1.5 w-full rounded-xl border border-guild-700 bg-guild-950 px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400">
                <option value="all">Online and local</option><option value="online">Online / Remote</option><option value="physical">In-person / Local</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-guild-400">Maximum hourly rate
              <select value={filters.maxRate} onChange={(event) => onFiltersChange({ ...filters, maxRate: Number(event.target.value) })} className="mt-1.5 w-full rounded-xl border border-guild-700 bg-guild-950 px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400">
                <option value={500}>Any price</option><option value={50}>Up to $50/hr</option><option value={100}>Up to $100/hr</option><option value={140}>Up to $140/hr</option><option value={175}>Up to $175/hr</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-guild-400">Minimum rating
              <select value={filters.minRating ?? 0} onChange={(event) => onFiltersChange({ ...filters, minRating: Number(event.target.value) })} className="mt-1.5 w-full rounded-xl border border-guild-700 bg-guild-950 px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400">
                <option value={0}>Any rating</option><option value={4}>4.0+ stars</option><option value={4.5}>4.5+ stars</option><option value={4.8}>4.8+ stars</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-guild-400">Sort by
              <select value={filters.sortBy} onChange={(event) => onFiltersChange({ ...filters, sortBy: event.target.value as DirectoryFilters['sortBy'] })} className="mt-1.5 w-full rounded-xl border border-guild-700 bg-guild-950 px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400">
                <option value="recommended">Recommended</option><option value="rating">Top rated</option><option value="rate_asc">Lowest price</option><option value="rate_desc">Highest price</option>
              </select>
            </label>
          </div>
          {hasActiveFilters && <div className="mt-3 flex justify-end"><button type="button" onClick={resetFilters} className="text-xs font-bold text-emerald-300 hover:text-emerald-200">Clear all filters</button></div>}
        </div>

        {filteredProviders.length ? (
          <div data-testid="provider-grid" className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredProviders.map((provider) => <ServiceCard key={provider.id} provider={provider} onSelect={onSelectProvider} />)}
          </div>
        ) : (
          <div className="rounded-3xl border border-guild-700 bg-guild-900 px-6 py-14 text-center">
            <h3 className="text-lg font-bold text-white">No matching services yet</h3>
            <p className="mt-2 text-sm text-guild-400">Try a broader search, a different location, or a higher price limit.</p>
            <button type="button" onClick={resetFilters} className="mt-5 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-bold text-guild-950">Reset filters</button>
          </div>
        )}
      </section>

      <section aria-labelledby="trust-heading" className="mx-auto mt-16 max-w-[1240px] px-5 sm:px-8">
        <div className="rounded-[28px] border border-emerald-500/30 bg-guild-trust p-6 shadow-2xl shadow-black/20 sm:p-9">
          <div className="grid gap-8 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">Guildwork guarantee &amp; trust</p>
              <h2 id="trust-heading" className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">Confidence starts with clear terms.</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/65">Payments are processed through Whop, and Guildwork checks payment status before treating a booking as paid. Always review the booking terms and provider details before you proceed.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-200">Payment status verification</span>
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-white/70">Transparent booking details</span>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-emerald-300/20 bg-black/15 p-4">
                <LockKeyhole className="h-5 w-5 text-emerald-300" />
                <h3 className="mt-3 text-sm font-bold text-white">Payment protection</h3>
                <p className="mt-1 text-xs leading-5 text-white/60">Whop payment status is verified before a booking is marked paid. Escrow release-on-completion is not currently advertised as an active feature.</p>
              </div>
              <div className="rounded-2xl border border-emerald-300/20 bg-black/15 p-4">
                <CreditCard className="h-5 w-5 text-emerald-300" />
                <h3 className="mt-3 text-sm font-bold text-white">Supported payment methods</h3>
                <p className="mt-1 text-xs leading-5 text-white/60">Whop shows the methods available to each customer at checkout. M-Pesa, cards and bank transfer availability must be confirmed in your live Kenya checkout before being promised.</p>
              </div>
            </div>
          </div>
          <div className="mt-7 grid gap-3 border-t border-emerald-200/10 pt-6 sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-300/20 bg-black/10 p-3.5">
              <BadgeCheck className="h-5 w-5 shrink-0 text-emerald-300" />
              <div><h3 className="text-xs font-bold text-white">Identity verified</h3><p className="mt-0.5 text-[11px] text-white/55">Verified badge shown only when confirmed</p></div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-300/20 bg-black/10 p-3.5">
              <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-300" />
              <div><h3 className="text-xs font-bold text-white">Secure payments</h3><p className="mt-0.5 text-[11px] text-white/55">Checkout processed by Whop</p></div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-300/20 bg-black/10 p-3.5">
              <Sparkles className="h-5 w-5 shrink-0 text-emerald-300" />
              <div><h3 className="text-xs font-bold text-white">Expert profiles</h3><p className="mt-0.5 text-[11px] text-white/55">Review skills, experience and work details</p></div>
            </div>
          </div>
          <p className="mt-5 text-[11px] leading-5 text-white/45">Guildwork does not currently claim to hold funds in escrow or release them only after job completion. Payment timing and available methods follow the verified Whop checkout and payout terms.</p>
        </div>
      </section>

      <section className="mx-auto mt-12 max-w-[1240px] px-5 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-guild-700 bg-guild-900 p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-emerald-300"><Sparkles className="h-3.5 w-3.5" />For independent professionals</div>
            <h2 className="mt-2 text-xl font-bold text-white">Turn your skills into booked work.</h2>
            <p className="mt-1 text-sm text-guild-400">Create a profile and reach customers looking for your service.</p>
          </div>
          <button type="button" onClick={onBecomePro} className="shrink-0 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-guild-950 hover:bg-emerald-300">Become a Provider</button>
        </div>
      </section>
    </div>
  );
}
