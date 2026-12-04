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
    <section aria-labelledby="marketplace-hero-title" className="relative isolate overflow-hidden border-b border-guild-800 bg-guild-950 text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-28 -top-40 h-[34rem] w-[34rem] rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="absolute -bottom-56 left-[18%] h-[34rem] w-[34rem] rounded-full bg-cyan-700/15 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(16,185,129,0.09),transparent_52%)]" />
      </div>
      <div className="relative mx-auto grid max-w-[1240px] gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.02fr_.98fr] lg:items-center">
        <div>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            One marketplace. Work anywhere.
          </div>
          <h1 id="marketplace-hero-title" className="max-w-2xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            Get the right help.
            <span className="mt-1 block bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-200 bg-clip-text text-transparent">Online or right around the corner.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-guild-100/75 sm:text-lg">
            Hire digital specialists for remote work, or find local professionals for hands-on jobs and everyday services.
          </p>
          <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-guild-400">
            <span>{providerCount.toLocaleString()} profiles to explore</span>
            <span className="hidden text-guild-700 sm:inline">•</span>
            <span>Browse freely before you sign up</span>
          </div>
        </div>

        <form
          className="rounded-3xl border border-white/10 bg-guild-900/90 p-3 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-4"
          onSubmit={(event) => { event.preventDefault(); document.getElementById('directory-catalog')?.scrollIntoView({ behavior: 'smooth' }); }}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block rounded-2xl border border-guild-700 bg-guild-950/80 px-4 py-3.5 transition-colors focus-within:border-emerald-400/70">
              <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-guild-400">What service do you need?</span>
              <span className="flex items-center gap-2.5">
                <Search className="h-4 w-4 shrink-0 text-emerald-400" />
                <input
                  value={filters.query}
                  onChange={(event) => onFiltersChange({ ...filters, query: event.target.value })}
                  placeholder="e.g. website design, plumbing"
                  className="min-w-0 w-full bg-transparent text-sm text-white outline-none placeholder:text-guild-500"
                />
              </span>
            </label>
            <label className="block rounded-2xl border border-guild-700 bg-guild-950/80 px-4 py-3.5 transition-colors focus-within:border-emerald-400/70">
              <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-guild-400">Where do you need it?</span>
              <span className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 shrink-0 text-emerald-400" />
                <input
                  value={filters.location ?? ''}
                  onChange={(event) => onFiltersChange({ ...filters, location: event.target.value })}
                  placeholder="City, town or area"
                  className="min-w-0 w-full bg-transparent text-sm text-white outline-none placeholder:text-guild-500"
                />
              </span>
            </label>
          </div>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1 rounded-xl border border-guild-700 bg-guild-950 p-1" aria-label="Service location">
              {modes.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  aria-pressed={filters.serviceMode === mode.value}
                  onClick={() => onFiltersChange({ ...filters, serviceMode: mode.value })}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${filters.serviceMode === mode.value ? 'bg-emerald-400 text-guild-950 shadow-sm' : 'text-guild-400 hover:text-white'}`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-guild-950 transition-colors hover:bg-emerald-300">
              Find a service <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-3 text-center text-[11px] text-guild-500">Explore listings and provider profiles without creating an account.</p>
        </form>
      </div>
    </section>
  );
}
