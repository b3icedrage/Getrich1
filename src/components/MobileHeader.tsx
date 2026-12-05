import React, { useState } from 'react';
import { Search, X, UserRound } from 'lucide-react';

interface MobileHeaderProps {
  userName?: string | null;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenAccount: () => void;
}

export function MobileHeader({ userName, searchQuery, onSearchChange, onOpenAccount }: MobileHeaderProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const initials = userName?.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase();

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-[#0B111E]/90 px-4 py-3 text-slate-50 shadow-sm backdrop-blur-md md:hidden">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <a href="/explore" aria-label="Guildwork home" className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-lg font-black text-slate-950 shadow-[0_0_22px_rgba(16,185,129,0.22)]">G</span>
          <span className="truncate text-lg font-extrabold tracking-tight text-white">Guildwork</span>
        </a>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={() => setSearchOpen((open) => !open)} aria-label={searchOpen ? 'Close search' : 'Open search'} aria-expanded={searchOpen} className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-900/70 text-slate-200 transition hover:border-emerald-500/60 hover:text-emerald-300">
            {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>
          <button type="button" onClick={onOpenAccount} aria-label="Open account" className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-emerald-400/40 bg-slate-800 text-sm font-bold text-emerald-300">
            {initials || <UserRound className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {searchOpen && (
        <form className="absolute inset-x-0 top-full border-b border-slate-800 bg-[#0B111E] p-3 shadow-xl" onSubmit={(event) => { event.preventDefault(); setSearchOpen(false); }}>
          <label htmlFor="guildwork-mobile-header-search" className="sr-only">Search services</label>
          <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-[#131B2E] px-3">
            <Search className="h-4 w-4 shrink-0 text-emerald-400" />
            <input id="guildwork-mobile-header-search" autoFocus value={searchQuery} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search services or providers..." className="min-w-0 flex-1 bg-transparent py-3 text-sm text-white outline-none placeholder:text-slate-500" />
            {searchQuery && <button type="button" onClick={() => onSearchChange('')} aria-label="Clear search" className="text-xs text-slate-400">Clear</button>}
          </div>
        </form>
      )}
    </header>
  );
}
