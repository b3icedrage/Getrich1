import React, { useState } from 'react';
import { Bell, CalendarDays, Compass, CreditCard, Home, Search, Sparkles, UserRound } from 'lucide-react';

export type ActiveTab = 'home' | 'directory' | 'onlineServices' | 'localServices' | 'bookings' | 'notifications' | 'payouts' | 'profile' | 'subscriptions' | 'legal';

interface HeaderProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  isSignedIn: boolean;
  hasProfile: boolean;
  unreadNotifications?: number;
  userName?: string | null;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenSignIn: () => void;
  onOpenAccount: () => void;
}

export function Header({ activeTab, onNavigate, isSignedIn, hasProfile, unreadNotifications = 0, userName, searchQuery, onSearchChange, onOpenSignIn, onOpenAccount }: HeaderProps) {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const navItems = [
    { id: 'home' as ActiveTab, label: 'Home', Icon: Home },
    { id: 'directory' as ActiveTab, label: 'Explore', Icon: Compass },
    { id: 'bookings' as ActiveTab, label: 'Bookings', Icon: CalendarDays },
    { id: 'subscriptions' as ActiveTab, label: 'Plans', Icon: CreditCard },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 text-slate-900 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 md:h-16 md:px-6">
        <button type="button" onClick={() => onNavigate('home')} className="flex shrink-0 items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white"><Sparkles className="h-4 w-4" /></span>
          <span className="text-xl font-bold tracking-tight text-slate-950">Oryveka</span>
        </button>
        <div className="hidden items-center rounded-full bg-slate-100 p-1 md:flex">
          <button onClick={() => onNavigate('onlineServices')} className={`rounded-full px-4 py-2 text-xs font-semibold ${activeTab !== 'localServices' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}><span className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_#10B981]" />Online</button>
          <button onClick={() => onNavigate('localServices')} className={`rounded-full px-4 py-2 text-xs font-semibold ${activeTab === 'localServices' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>Local</button>
        </div>
        <div className="relative hidden min-w-[220px] max-w-sm flex-1 md:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={searchQuery} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search services or providers..." className="w-full rounded-full bg-slate-100 py-2.5 pl-10 pr-4 text-sm outline-none ring-indigo-500/20 placeholder:text-slate-400 focus:ring-2" />
        </div>
        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {navItems.map(({ id, label, Icon }) => <button key={id} type="button" onClick={() => onNavigate(id)} aria-current={activeTab === id ? 'page' : undefined} className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold ${activeTab === id ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}><Icon className="h-4 w-4" />{label}</button>)}
          {hasProfile && <button type="button" onClick={() => onNavigate('profile')} className="rounded-full px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-50">My profile</button>}
        </nav>
        <div className="relative flex shrink-0 items-center gap-2">
          <button type="button" onClick={() => setMobileSearchOpen((open) => !open)} aria-label="Search" className="rounded-full p-2 text-slate-500 hover:bg-slate-100 md:hidden"><Search className="h-5 w-5" /></button>
          <button type="button" onClick={() => onNavigate('notifications')} aria-label="Notifications" className="relative rounded-full p-2 text-slate-500 hover:bg-slate-100"><Bell className="h-5 w-5" />{unreadNotifications > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-indigo-600 ring-2 ring-white" />}</button>
          {isSignedIn ? <button type="button" onClick={onOpenAccount} aria-label={`Open account menu for ${userName || 'user'}`} className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700 ring-1 ring-indigo-100">{userName?.trim()?.[0]?.toUpperCase() || <UserRound className="h-4 w-4" />}</button> : <button type="button" onClick={onOpenSignIn} className="rounded-full bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700">Sign in</button>}
        </div>
        {mobileSearchOpen && <div className="absolute inset-x-0 top-full border-b border-slate-200 bg-white p-3 shadow-md md:hidden"><div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input autoFocus value={searchQuery} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search services or providers..." className="w-full rounded-full bg-slate-100 py-3 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-indigo-500/20" /></div></div>}
      </div>
    </header>
  );
}
