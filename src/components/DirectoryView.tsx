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
    <div className="pb-16">
      <MarketplaceHero filters={filters} onFiltersChange={onFiltersChange} providerCount={providers.filter((provider) => provider.isActive).length} />

      <section aria-label="Explore service types" className="mx-auto max-w-[1200px] px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">Two ways to get it done</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">Find help that fits the job</h2>
          </div>
          <button type="button" onClick={() => setCategory('All')} className="text-sm font-semibold text-blue-700 hover:text-blue-900">Browse all services</button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <button type="button" onClick={() => onFiltersChange({ ...filters, serviceMode: 'online', category: 'All' })} className={`group rounded-2xl border p-6 text-left transition-all hover:-translate-y-0.5 hover:shadow-lg ${filters.serviceMode === 'online' ? 'border-blue-700 bg-blue-50' : 'border-zinc-200 bg-white hover:border-blue-300'}`}>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-800"><Globe2 className="h-5 w-5" /></span>
            <span className="mt-5 block text-lg font-semibold text-zinc-950">Digital &amp; Remote</span>
            <span className="mt-2 block max-w-md text-sm leading-6 text-zinc-600">Hire designers, developers, marketers, consultants and other specialists who can work from anywhere.</span>
            <span className="mt-5 block text-xs font-semibold text-blue-700">Explore remote services →</span>
            <span className="mt-5 flex flex-wrap gap-2">{DIGITAL_CATEGORIES.map((category) => <span key={category} onClick={(event) => { event.stopPropagation(); setCategory(category); }} className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] text-zinc-600">{category}</span>)}</span>
          </button>
          <button type="button" onClick={() => onFiltersChange({ ...filters, serviceMode: 'physical', category: 'All' })} className={`group rounded-2xl border p-6 text-left transition-all hover:-translate-y-0.5 hover:shadow-lg ${filters.serviceMode === 'physical' ? 'border-blue-700 bg-blue-50' : 'border-zinc-200 bg-white hover:border-blue-300'}`}>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800"><MapPinned className="h-5 w-5" /></span>
            <span className="mt-5 block text-lg font-semibold text-zinc-950">In-Person &amp; Local</span>
            <span className="mt-2 block max-w-md text-sm leading-6 text-zinc-600">Find tradespeople, home services, coaches and local professionals who can come to you.</span>
            <span className="mt-5 block text-xs font-semibold text-blue-700">Explore local services →</span>
            <span className="mt-5 flex flex-wrap gap-2">{LOCAL_CATEGORIES.map((category) => <span key={category} onClick={(event) => { event.stopPropagation(); setCategory(category); }} className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] text-zinc-600">{category}</span>)}</span>
          </button>
        </div>
      </section>

      <section id="directory-catalog" aria-labelledby="directory-heading" className="mx-auto max-w-[1200px] scroll-mt-24 px-5 sm:px-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">Guildwork directory</p>
            <h2 id="directory-heading" className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">Browse available professionals</h2>
          </div>
          <p className="text-xs text-zinc-500">{filteredProviders.length} matching {filteredProviders.length === 1 ? 'provider' : 'providers'}</p>
        </div>

        <div className="mb-6 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setCategory('All')} className={`rounded-full px-3 py-2 text-xs font-semibold ${filters.category === 'All' ? 'bg-zinc-950 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'}`}>All categories</button>
            {SERVICE_CATEGORIES.map((category) => <button key={category} type="button" onClick={() => setCategory(category)} className={`rounded-full px-3 py-2 text-xs font-semibold ${filters.category === category ? 'bg-zinc-950 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'}`}>{category}</button>)}
          </div>
          <div className="mt-4 grid gap-3 border-t border-zinc-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-medium text-zinc-600">Delivery
              <select value={filters.serviceMode} onChange={(event) => onFiltersChange({ ...filters, serviceMode: event.target.value as DirectoryFilters['serviceMode'] })} className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900">
                <option value="all">Online and local</option><option value="online">Online / Remote</option><option value="physical">In-person / Local</option>
              </select>
            </label>
            <label className="text-xs font-medium text-zinc-600">Maximum hourly rate
              <select value={filters.maxRate} onChange={(event) => onFiltersChange({ ...filters, maxRate: Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900">
                <option value={500}>Any price</option><option value={50}>Up to $50/hr</option><option value={100}>Up to $100/hr</option><option value={140}>Up to $140/hr</option><option value={175}>Up to $175/hr</option>
              </select>
            </label>
            <label className="text-xs font-medium text-zinc-600">Minimum rating
              <select value={filters.minRating ?? 0} onChange={(event) => onFiltersChange({ ...filters, minRating: Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900">
                <option value={0}>Any rating</option><option value={4}>4.0+ stars</option><option value={4.5}>4.5+ stars</option><option value={4.8}>4.8+ stars</option>
              </select>
            </label>
            <label className="text-xs font-medium text-zinc-600">Sort by
              <select value={filters.sortBy} onChange={(event) => onFiltersChange({ ...filters, sortBy: event.target.value as DirectoryFilters['sortBy'] })} className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900">
                <option value="recommended">Recommended</option><option value="rating">Top rated</option><option value="rate_asc">Lowest price</option><option value="rate_desc">Highest price</option>
              </select>
            </label>
          </div>
          {hasActiveFilters && <div className="mt-3 flex justify-end"><button type="button" onClick={resetFilters} className="text-xs font-semibold text-blue-700 hover:text-blue-900">Clear all filters</button></div>}
        </div>

        {filteredProviders.length ? (
          <div data-testid="provider-grid" className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredProviders.map((provider) => <ServiceCard key={provider.id} provider={provider} onSelect={onSelectProvider} />)}
          </div>
        ) : (
          <div className="rounded-2xl border border-zinc-200 bg-white px-6 py-14 text-center">
            <h3 className="text-lg font-semibold text-zinc-950">No matching services yet</h3>
            <p className="mt-2 text-sm text-zinc-600">Try a broader search, a different location, or a higher price limit.</p>
            <button type="button" onClick={resetFilters} className="mt-5 rounded-lg bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white">Reset filters</button>
          </div>
        )}
      </section>

      <section aria-labelledby="trust-heading" className="mx-auto mt-16 max-w-[1200px] px-5 sm:px-8">
        <div className="rounded-3xl bg-zinc-950 px-6 py-10 text-white sm:px-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-300">Trust comes first</p>
            <h2 id="trust-heading" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">How Guildwork helps protect your booking</h2>
            <p className="mt-3 text-sm leading-6 text-zinc-300">Payments and seller transfers are processed through Whop. Check the payment options shown at checkout for your country and account.</p>
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            <div><LockKeyhole className="h-6 w-6 text-blue-300" /><h3 className="mt-3 text-sm font-semibold">Payment verification</h3><p className="mt-2 text-xs leading-5 text-zinc-400">Getrich1 verifies the Whop payment before treating a booking as paid. Review the agreed deliverables before approving the next payment step.</p></div>
            <div><BadgeCheck className="h-6 w-6 text-blue-300" /><h3 className="mt-3 text-sm font-semibold">Seller checks</h3><p className="mt-2 text-xs leading-5 text-zinc-400">Seller payout onboarding includes Whop identity and account verification. Verification badges are reserved for accounts with confirmed status.</p></div>
            <div><CreditCard className="h-6 w-6 text-blue-300" /><h3 className="mt-3 text-sm font-semibold">Secure checkout</h3><p className="mt-2 text-xs leading-5 text-zinc-400">Checkout is handled by Whop. Cards and any supported local payment methods are presented by Whop when available; availability can vary by region.</p></div>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-white/10 pt-5 text-xs text-zinc-400"><ShieldCheck className="h-4 w-4 text-blue-300" />Always confirm the payment method and terms displayed on the secure checkout page.</div>
        </div>
      </section>

      <section className="mx-auto mt-12 max-w-[1200px] px-5 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-5 rounded-2xl border border-zinc-200 bg-white p-6 sm:flex-row sm:items-center sm:p-8">
          <div><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-blue-700"><Sparkles className="h-3.5 w-3.5" />For independent professionals</div><h2 className="mt-2 text-xl font-semibold text-zinc-950">Turn your skills into booked work.</h2><p className="mt-1 text-sm text-zinc-600">Create a profile and reach customers looking for your service.</p></div>
          <button type="button" onClick={onBecomePro} className="shrink-0 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800">Become a Provider</button>
        </div>
      </section>
    </div>
  );
}
