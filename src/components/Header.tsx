import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';

export type ActiveTab = 'directory' | 'bookings' | 'notifications' | 'payouts' | 'profile' | 'subscriptions';

interface HeaderProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  isSignedIn: boolean;
  hasProfile: boolean;
  unreadNotifications?: number;
  userName?: string | null;
  onOpenSignIn: () => void;
  onSignOut: () => void;
}

export function Header({
  activeTab, onNavigate, isSignedIn, hasProfile, unreadNotifications = 0,
  userName, onOpenSignIn, onSignOut,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'directory', label: 'Directory' },
    { id: 'bookings', label: 'My Bookings' },
    { id: 'notifications', label: unreadNotifications > 0 ? `Notifications (${unreadNotifications > 99 ? '99+' : unreadNotifications})` : 'Notifications' },
    { id: 'payouts', label: 'Seller Payouts' },
    { id: 'profile', label: hasProfile ? 'My Profile' : 'Provider Profile' },
    { id: 'subscriptions', label: 'Subscriptions' },
  ];
  const handleNav = (tab: ActiveTab) => { onNavigate(tab); setMobileMenuOpen(false); };

  return (
    <header className="sticky top-0 z-30 border-b border-guild-800 bg-guild-950/95 text-white shadow-lg shadow-black/10 backdrop-blur-xl">
      <div className="mx-auto flex h-[70px] max-w-[1240px] items-center justify-between gap-4 px-5 sm:px-8">
        <button type="button" onClick={() => handleNav('directory')} className="shrink-0 font-display text-xl font-extrabold tracking-tight text-white hover:text-emerald-300">
          Guild<span className="text-emerald-400">work</span>
        </button>
        <nav aria-label="Primary" className="hidden items-center gap-5 text-sm font-medium lg:flex">
          {navItems.map((item) => <button key={item.id} type="button" onClick={() => handleNav(item.id)} aria-current={activeTab === item.id ? 'page' : undefined} className={`whitespace-nowrap border-b-2 py-1.5 transition-colors ${activeTab === item.id ? 'border-emerald-400 text-white' : 'border-transparent text-guild-400 hover:text-white'}`}>{item.label}</button>)}
        </nav>
        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <button type="button" onClick={() => handleNav('directory')} className="rounded-xl border border-guild-700 bg-guild-900 px-3.5 py-2.5 text-xs font-semibold text-guild-100 transition-colors hover:border-emerald-400/50 hover:text-white">Find a Service</button>
          <button type="button" onClick={() => handleNav('profile')} className="rounded-xl bg-emerald-400 px-3.5 py-2.5 text-xs font-bold text-guild-950 shadow-sm transition-colors hover:bg-emerald-300">Become a Provider</button>
          {isSignedIn ? (
            <button type="button" onClick={onSignOut} aria-label={`Sign out ${userName ?? 'account'}`} className="ml-1 px-2 py-2 text-xs font-medium text-guild-400 hover:text-white">Sign out</button>
          ) : (
            <button type="button" onClick={onOpenSignIn} className="ml-1 px-2 py-2 text-xs font-medium text-guild-400 hover:text-white">Sign in</button>
          )}
        </div>
        <button type="button" onClick={() => setMobileMenuOpen((open) => !open)} aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={mobileMenuOpen} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-guild-700 bg-guild-900 text-guild-100 md:hidden">
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {mobileMenuOpen && (
        <div className="space-y-2 border-t border-guild-800 bg-guild-900 px-5 py-4 md:hidden">
          <button type="button" onClick={() => handleNav('directory')} className="w-full rounded-xl border border-guild-700 px-4 py-3 text-left text-sm font-semibold text-guild-100">Find a Service</button>
          <button type="button" onClick={() => handleNav('profile')} className="w-full rounded-xl bg-emerald-400 px-4 py-3 text-left text-sm font-bold text-guild-950">Become a Provider</button>
          <div className="grid grid-cols-2 gap-2 border-t border-guild-800 pt-3">
            {navItems.map((item) => <button key={item.id} type="button" onClick={() => handleNav(item.id)} className={`rounded-lg px-3 py-2.5 text-left text-xs font-medium ${activeTab === item.id ? 'bg-guild-800 text-white' : 'text-guild-400 hover:bg-guild-850 hover:text-white'}`}>{item.label}</button>)}
          </div>
          {isSignedIn ? <button type="button" onClick={() => { onSignOut(); setMobileMenuOpen(false); }} className="w-full rounded-xl bg-guild-800 px-4 py-3 text-sm font-semibold text-white">Sign out ({userName ? userName.split(' ')[0] : 'Account'})</button> : <button type="button" onClick={() => { onOpenSignIn(); setMobileMenuOpen(false); }} className="w-full px-4 py-2 text-sm font-medium text-guild-400">Sign in</button>}
        </div>
      )}
    </header>
  );
}
