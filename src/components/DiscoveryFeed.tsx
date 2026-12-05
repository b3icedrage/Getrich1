import React from 'react';
import { Bell, CheckCircle2, ChevronDown, Compass, Search, ShieldCheck, Star } from 'lucide-react';
import type { ReviewFeedItem } from './ReviewsHomeView';
import {
  SERVICE_CATEGORIES,
  type DirectoryFilters,
  type ProviderProfile,
  type ServiceCategory,
} from '../utils/marketplace';

interface DiscoveryFeedProps {
  providers: ProviderProfile[];
  filteredProviders: ProviderProfile[];
  reviews: ReviewFeedItem[];
  filters: DirectoryFilters;
  onFiltersChange: (next: DirectoryFilters) => void;
  onSelectProvider: (provider: ProviderProfile) => void;
}

const categoryChips: { label: string; value: 'All' | ServiceCategory }[] = [
  { label: 'All', value: 'All' },
  { label: 'Design', value: 'Design & Brand' },
  { label: 'Development', value: 'Engineering & Web' },
  { label: 'Marketing', value: 'Operations & Finance' },
  { label: 'Consulting', value: 'Coaching & Wellness' },
  { label: 'Local Services', value: 'Home & Trades' },
];

const tierClass = {
  starter: 'bg-slate-100 text-slate-700',
  pro: 'border border-indigo-200 bg-indigo-50 text-indigo-700',
  studio: 'border border-amber-200 bg-amber-50 text-amber-800',
};

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase() || 'O';
}

function bestReview(provider: ProviderProfile, reviews: ReviewFeedItem[]) {
  return reviews
    .filter((review) => review.providerName.toLowerCase() === provider.fullName.toLowerCase())
    .sort((a, b) => b.rating - a.rating)[0];
}

export function DiscoveryFeed({ providers, filteredProviders, reviews, filters, onFiltersChange, onSelectProvider }: DiscoveryFeedProps) {
  const setMode = (mode: 'online' | 'physical') => onFiltersChange({
    ...filters,
    serviceMode: mode,
    location: mode === 'online' ? '' : filters.location,
    userLat: mode === 'online' ? undefined : filters.userLat,
    userLng: mode === 'online' ? undefined : filters.userLng,
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="sticky top-14 z-30 border-b border-slate-200 bg-white/95 backdrop-blur md:top-16">
        <div className="mx-auto max-w-[1440px] px-4 pt-3 sm:px-6">
          <div className="flex rounded-full bg-slate-100 p-1 md:hidden">
            <button onClick={() => setMode('online')} className={`flex-1 rounded-full py-2 text-sm font-semibold ${filters.serviceMode !== 'physical' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}><span className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-500" />Online</button>
            <button onClick={() => setMode('physical')} className={`flex-1 rounded-full py-2 text-sm font-semibold ${filters.serviceMode === 'physical' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>Local</button>
          </div>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-3 md:mt-0">
            {categoryChips.map((chip) => (
              <button key={chip.value} onClick={() => onFiltersChange({ ...filters, category: chip.value })} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${filters.category === chip.value ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}>{chip.label}</button>
            ))}
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">Reviews-first discovery</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Find work worth trusting.</h1>
            <p className="mt-1 text-sm text-slate-500">Explore providers, backed by real customer feedback.</p>
          </div>
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={filters.query} onChange={(event) => onFiltersChange({ ...filters, query: event.target.value })} placeholder="Search services or providers..." className="w-full rounded-full bg-slate-100 py-3 pl-10 pr-4 text-sm outline-none ring-indigo-500/20 placeholder:text-slate-400 focus:ring-2" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredProviders.map((provider) => {
            const review = bestReview(provider, reviews);
            const tier = provider.whopPlanTier ?? 'starter';
            return (
              <button key={provider.id} type="button" onClick={() => onSelectProvider(provider)} className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500">
                <div className="min-h-[104px] bg-slate-800 p-4 text-white">
                  <p className="text-sm leading-relaxed text-slate-100">{review ? `“${review.comment}”` : '“A client review will appear here once this provider has received verified feedback.”'}</p>
                  {review && <p className="mt-2 text-[11px] font-medium text-slate-300">— {review.reviewerName}</p>}
                </div>
                <div className="flex items-center gap-3 px-4 pb-2 pt-4">
                  {provider.avatarUrl ? <img src={provider.avatarUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover md:h-14 md:w-14" /> : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-bold text-slate-600 md:h-14 md:w-14">{initials(provider.fullName)}</span>}
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-slate-950">{provider.fullName}</span>
                      {provider.isVerified && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"><CheckCircle2 className="h-3 w-3" />Verified</span>}
                    </span>
                    <span className="mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${tierClass[tier]}">{tier}</span>
                    <span className="mt-1 block truncate text-xs text-slate-500">{provider.headline}</span>
                  </span>
                </div>
                <div className="px-4 py-2">
                  <div className="flex items-center gap-1 text-xs"><span className="flex text-amber-500">{Array.from({ length: 5 }, (_, i) => <Star key={i} className={`h-3.5 w-3.5 ${i < Math.round(provider.rating) ? 'fill-current' : ''}`} />)}</span><span className="ml-1 font-semibold text-slate-800">{provider.rating.toFixed(1)}</span><span className="text-slate-400">({provider.ratingCount ?? provider.completedBookings} reviews)</span><span className="ml-auto text-right text-xs font-semibold text-slate-900">Starting ${provider.hourlyRate}</span></div>
                  <p className="mt-2 line-clamp-2 text-sm font-semibold text-slate-900">{provider.headline}</p>
                  <p className="mt-1 text-xs text-slate-500">{provider.location || (provider.serviceMode === 'online' ? 'Remote' : 'Location not listed')}</p>
                </div>
                <div className="px-4 pb-4 pt-2"><span className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700"><ShieldCheck className="h-4 w-4" />Escrow Protected</span></div>
              </button>
            );
          })}
        </div>
        {filteredProviders.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <Compass className="mx-auto h-8 w-8 text-slate-400" />
            <h2 className="mt-3 text-base font-semibold">No matching providers yet</h2>
            <p className="mt-1 text-sm text-slate-500">Try another category or search term.</p>
            <button onClick={() => onFiltersChange({ ...filters, query: '', category: 'All', serviceMode: 'all' })} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">Clear filters</button>
          </div>
        )}
        <p className="mt-8 text-center text-xs text-slate-400">{providers.filter((provider) => provider.isActive).length} active providers · Reviews shown only when real review records exist</p>
      </main>
    </div>
  );
}
