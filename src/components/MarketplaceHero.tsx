import React from 'react';
import { ArrowRight, MapPin, Search, Sparkles } from 'lucide-react';
import type { DirectoryFilters } from '../utils/marketplace';

interface MarketplaceHeroProps {
  filters: DirectoryFilters;
  onFiltersChange: (next: DirectoryFilters) => void;
  providerCount: number;
}

export function MarketplaceHero({ filters, onFiltersChange, providerCount }: MarketplaceHeroProps) {
  const modes = [
    { value: 'all', label: 'Everywhere' },
    { value: 'online', label: 'Online / Remote' },
    { value: 'physical', label: 'In-person / Local' },
  ] as const;

  return (
    <section aria-labelledby="marketplace-hero-title" className="relative overflow-hidden bg-zinc-950 text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-30">
        <div className="absolute -right-24 -top-36 h-96 w-96 rounded-full bg-blue-600 blur-3xl" />
        <div className="absolute -bottom-48 left-1/4 h-96 w-96 rounded-full bg-indigo-500 blur-3xl" />
      </div>
      <div className="relative mx-auto grid max-w-[1200px] gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
        <div>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-blue-100">
            <Sparkles className="h-3.5 w-3.5" />
            One marketplace. Work anywhere.
          </div>
          <h1 id="marketplace-hero-title" className="max-w-2xl text-4xl font-semibold leading-[1.06] tracking-tight sm:text-5xl lg:text-6xl">
            Get the right help.
            <span className="block text-blue-300">Online or right around the corner.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-zinc-300 sm:text-lg">
            Hire digital specialists for remote work, or find trusted local professionals for hands-on jobs and everyday services.
          </p>
          <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-zinc-300">
            <span>{providerCount.toLocaleString()} services and professionals to explore</span>
            <span className="hidden text-zinc-600 sm:inline">•</span>
            <span>Browse freely before you sign up</span>
          </div>
        </div>

        <form
          className="rounded-2xl border border-white/15 bg-white p-3 text-zinc-950 shadow-2xl shadow-black/20 sm:p-4"
          onSubmit={(event) => { event.preventDefault(); document.getElementById('directory-catalog')?.scrollIntoView({ behavior: 'smooth' }); }}
        >
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr]">
            <label className="block rounded-xl bg-zinc-50 px-4 py-3">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">What service do you need?</span>
              <span className="flex items-center gap-2">
                <Search className="h-4 w-4 shrink-0 text-zinc-400" />
                <input
                  value={filters.query}
                  onChange={(event) => onFiltersChange({ ...filters, query: event.target.value })}
                  placeholder="e.g. website design, plumbing"
                  className="min-w-0 w-full bg-transparent text-sm text-zinc-950 outline-none placeholder:text-zinc-400"
                />
              </span>
            </label>
            <label className="block rounded-xl bg-zinc-50 px-4 py-3">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Where do you need it?</span>
              <span className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-zinc-400" />
                <input
                  value={filters.location ?? ''}
                  onChange={(event) => onFiltersChange({ ...filters, location: event.target.value })}
                  placeholder="City, town or area"
                  className="min-w-0 w-full bg-transparent text-sm text-zinc-950 outline-none placeholder:text-zinc-400"
                />
              </span>
            </label>
          </div>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1 rounded-xl bg-zinc-100 p-1" aria-label="Service location">
              {modes.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  aria-pressed={filters.serviceMode === mode.value}
                  onClick={() => onFiltersChange({ ...filters, serviceMode: mode.value })}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${filters.serviceMode === mode.value ? 'bg-white text-zinc-950 shadow-sm' : 'text-zinc-600 hover:text-zinc-950'}`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800">
              Find a service <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-3 text-center text-[11px] text-zinc-500">Explore listings and provider profiles without creating an account.</p>
        </form>
      </div>
    </section>
  );
}
