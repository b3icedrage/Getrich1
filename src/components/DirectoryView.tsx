import React, { useState } from 'react';
import { Search, SlidersHorizontal, ArrowUpRight, Star } from 'lucide-react';
import { HERO_STUDIO_IMAGE } from '../data/seedProviders';
import {
  SERVICE_CATEGORIES,
  formatServiceModeLabel,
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

function ProviderAvatar({ provider }: { provider: ProviderProfile }) {
  const [imgError, setImgError] = useState(false);
  const initials = provider.fullName
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if (!provider.avatarUrl || imgError) {
    return (
      <div className="w-14 h-14 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center shrink-0">
        <span className="font-display text-sm font-semibold text-zinc-700">
          {initials}
        </span>
      </div>
    );
  }

  return (
    <img
      src={provider.avatarUrl}
      alt={provider.fullName}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className="w-14 h-14 rounded-lg object-cover border border-zinc-200 shrink-0"
    />
  );
}

export function DirectoryView({
  providers,
  filteredProviders,
  filters,
  onFiltersChange,
  onSelectProvider,
  onBecomePro,
}: DirectoryViewProps) {
  const resetFilters = () => {
    onFiltersChange({
      query: '',
      serviceMode: 'all',
      category: 'All',
      maxRate: 500,
      sortBy: 'recommended',
    });
  };

  const hasActiveFilters =
    filters.query.trim() !== '' ||
    filters.serviceMode !== 'all' ||
    filters.category !== 'All' ||
    filters.maxRate < 500;

  return (
    <div className="space-y-12 pb-16">
      {/* Hero Split */}
      <section className="bg-white border-b border-zinc-200">
        <div className="max-w-[1200px] mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <h1 className="text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-bold tracking-tight text-zinc-950 text-balance">
              Book verified specialists for online and in-person work.
            </h1>
            <p className="mt-4 text-base text-zinc-600 max-w-[60ch] leading-relaxed">
              Search by skill, delivery mode, or hourly rate. Register your own professional profile in minutes and settle every booking or membership securely through Whop.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#directory-catalog"
                className="px-5 py-3 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                Explore Specialists
              </a>
              <button
                type="button"
                onClick={onBecomePro}
                className="px-5 py-3 text-sm font-medium text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-lg hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                List Your Skills
              </button>
            </div>

            <dl className="mt-10 pt-6 border-t border-zinc-200 grid grid-cols-3 gap-3 sm:gap-6 max-w-lg">
              <div>
                <dt className="text-xs text-zinc-500 whitespace-nowrap">Specialists</dt>
                <dd className="text-base sm:text-lg font-semibold font-mono tabular-nums text-zinc-950 mt-0.5">
                  {providers.filter((p) => p.isActive).length}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500 whitespace-nowrap">Delivery</dt>
                <dd className="text-base sm:text-lg font-semibold text-zinc-950 mt-0.5 whitespace-nowrap">
                  Online &amp; Local
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500 whitespace-nowrap">Payments</dt>
                <dd className="text-base sm:text-lg font-semibold text-zinc-950 mt-0.5 whitespace-nowrap">
                  Whop Checkout
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-5">
            <div className="h-64 sm:h-80 lg:h-full w-full rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100">
              <img
                src={HERO_STUDIO_IMAGE}
                alt="Specialists collaborating in a modern architectural studio workshop"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Search & Filter Workspace */}
      <section id="directory-catalog" className="max-w-[1200px] mx-auto px-6 space-y-6">
        <div className="bg-white border border-zinc-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
            <div className="lg:col-span-5 relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="directory-search" className="sr-only">
                Search skills, professionals, or cities
              </label>
              <input
                id="directory-search"
                type="search"
                value={filters.query}
                onChange={(e) =>
                  onFiltersChange({ ...filters, query: e.target.value })
                }
                placeholder="Search skills (e.g. React, EV Chargers, Austin)..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-950 focus:bg-white focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div className="lg:col-span-4 flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'All Services' },
                  { id: 'online', label: 'Online' },
                  { id: 'physical', label: 'In-Person' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() =>
                    onFiltersChange({ ...filters, serviceMode: mode.id })
                  }
                  className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filters.serviceMode === mode.id
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="directory-category" className="sr-only">
                Filter by category
              </label>
              <select
                id="directory-category"
                value={filters.category}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    category: e.target.value as 'All' | ServiceCategory,
                  })
                }
                className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-950 focus:bg-white focus:border-blue-700 focus:outline-none"
              >
                <option value="All">All Categories</option>
                {SERVICE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600">
              <span className="inline-flex items-center gap-1.5 font-medium text-zinc-800">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="tabular-nums">
                  {filteredProviders.length}{' '}
                  {filteredProviders.length === 1 ? 'specialist' : 'specialists'} found
                </span>
              </span>

              <div className="flex items-center gap-2">
                <label htmlFor="directory-max-rate" className="text-zinc-500">
                  Max rate:
                </label>
                <select
                  id="directory-max-rate"
                  value={filters.maxRate}
                  onChange={(e) =>
                    onFiltersChange({
                      ...filters,
                      maxRate: Number(e.target.value),
                    })
                  }
                  className="px-2.5 py-1 text-xs bg-zinc-50 border border-zinc-200 rounded-md text-zinc-900 font-mono tabular-nums"
                >
                  <option value={500}>Any rate</option>
                  <option value={100}>Up to $100/hr</option>
                  <option value={140}>Up to $140/hr</option>
                  <option value={175}>Up to $175/hr</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="directory-sort" className="text-zinc-500">
                  Sort:
                </label>
                <select
                  id="directory-sort"
                  value={filters.sortBy}
                  onChange={(e) =>
                    onFiltersChange({
                      ...filters,
                      sortBy: e.target.value as DirectoryFilters['sortBy'],
                    })
                  }
                  className="px-2.5 py-1 text-xs bg-zinc-50 border border-zinc-200 rounded-md text-zinc-900"
                >
                  <option value="recommended">Recommended</option>
                  <option value="rating">Top Rated</option>
                  <option value="rate_asc">Lowest Rate</option>
                  <option value="rate_desc">Highest Rate</option>
                </select>
              </div>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-blue-700 hover:text-blue-900 underline underline-offset-4 cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Provider Grid */}
        {filteredProviders.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center">
            <h3 className="text-base font-semibold text-zinc-950">
              No specialists match your current filters
            </h3>
            <p className="text-sm text-zinc-600 mt-1 mb-5">
              Try broadening your search keywords, switching service mode, or increasing the hourly rate cap.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div
            data-testid="provider-grid"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {filteredProviders.map((provider) => (
              <article
                key={provider.id}
                className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 hover:border-zinc-300"
              >
                <div>
                  <div className="flex items-start gap-4">
                    <ProviderAvatar provider={provider} />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-semibold text-zinc-950 truncate">
                        {provider.fullName}
                      </h3>
                      <p className="text-xs text-zinc-500 mt-0.5 truncate">
                        {provider.category}
                      </p>
                    </div>
                  </div>

                  <p className="mt-4 text-sm font-medium text-zinc-900 leading-snug">
                    {provider.headline}
                  </p>

                  {/* Zero-pill clean unboxed metadata */}
                  <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
                    <span>{formatServiceModeLabel(provider.serviceMode)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{provider.location}</span>
                    {provider.whopPlanTier !== 'starter' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-blue-700 font-medium capitalize">
                          Whop {provider.whopPlanTier}
                        </span>
                      </>
                    )}
                  </div>

                  <p className="mt-3 text-xs text-zinc-600 leading-relaxed line-clamp-2">
                    {provider.skills.slice(0, 4).join(' · ')}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-zinc-100 flex items-center justify-between gap-4">
                  <div className="flex items-baseline gap-3">
                    <span className="text-base font-semibold font-mono tabular-nums text-zinc-950">
                      ${provider.hourlyRate}/hr
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-zinc-600 tabular-nums">
                      <Star className="w-3.5 h-3.5 text-zinc-900 fill-zinc-900" />
                      <span>{provider.rating.toFixed(1)}</span>
                      <span className="text-zinc-400">({provider.completedBookings})</span>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectProvider(provider)}
                    className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Book</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
