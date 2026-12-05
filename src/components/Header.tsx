import React, { useState } from 'react';
import { Bell, Menu, Sparkles, X } from 'lucide-react';

export type ActiveTab = 'directory' | 'onlineServices' | 'localServices' | 'bookings' | 'notifications' | 'payouts' | 'profile' | 'subscriptions';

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

export function Header({ activeTab, onNavigate, isSignedIn, hasProfile, unreadNotifications = 0, userName, onOpenSignIn, onSignOut }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'directory', label: 'Explore' },
    { id: 'bookings', label: 'Bookings' },
    { id: 'notifications', label: unreadNotifications > 0 ? `Notifications (${unreadNotifications > 99 ? '99+' : unreadNotifications})` : 'Notifications' },
    { id: 'payouts', label: 'Payouts' },
    { id: 'profile', label: hasProfile ? 'My Profile' : 'Provider Profile' },
    { id: 'subscriptions', label: 'Plans' },
  ];
  const handleNav = (tab: ActiveTab) => { onNavigate(tab); setMobileMenuOpen(false); };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0B151A]/95 text-white shadow-lg shadow-black/10 backdrop-blur-xl">
      <div className="mx-auto flex h-[70px] max-w-[1240px] items-center justify-between gap-4 px-5 sm:px-8">
        <button type="button" onClick={() => handleNav('directory')} className="group flex shrink-0 items-center gap-2.5 text-left">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400 text-[#06251D] shadow-lg shadow-emerald-950/30"><Sparkles className="h-5 w-5" /></span>
          <span className="font-display text-[21px] font-extrabold tracking-[-0.055em] text-[#F4F8F7] transition-colors group-hover:text-emerald-300">oryveka</span>
        </button>
        <nav aria-label="Primary" className="hidden items-center gap-5 text-sm font-medium lg:flex">
          {navItems.map((item) => <button key={item.id} type="button" onClick={() => handleNav(item.id)} aria-current={activeTab === item.id ? 'page' : undefined} className={`whitespace-nowrap border-b-2 py-1.5 transition-colors ${activeTab === item.id ? 'border-emerald-400 text-white' : 'border-transparent text-[#9FB1AD] hover:text-white'}`}>{item.label}</button>)}
        </nav>
        <div className="hidden shrink-0 items-center gap-2 md:flex">
          {isSignedIn && <button type="button" onClick={() => handleNav('notifications')} aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ''}`} className="relative mr-1 rounded-xl p-2.5 text-[#B2C4C0] hover:bg-white/5 hover:text-white"><Bell className="h-5 w-5" />{unreadNotifications > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#0B151A]" />}</button>}
          <button type="button" onClick={() => handleNav('directory')} className="rounded-xl border border-[#34464A] bg-[#17262B] px-3.5 py-2.5 text-xs font-semibold text-[#E4ECE9] transition-colors hover:border-emerald-400/50">Find a service</button>
          <button type="button" onClick={() => handleNav('profile')} className="rounded-xl bg-emerald-400 px-3.5 py-2.5 text-xs font-bold text-[#06251D] shadow-sm transition-colors hover:bg-emerald-300">Become a provider</button>
          {isSignedIn ? <button type="button" onClick={onSignOut} aria-label={`Sign out ${userName ?? 'account'}`} className="ml-1 px-2 py-2 text-xs font-medium text-[#9FB1AD] hover:text-white">Sign out</button> : <button type="button" onClick={onOpenSignIn} className="ml-1 px-2 py-2 text-xs font-medium text-[#9FB1AD] hover:text-white">Sign in</button>}
        </div>
        <button type="button" onClick={() => setMobileMenuOpen((open) => !open)} aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={mobileMenuOpen} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#34464A] bg-[#17262B] text-[#E4ECE9] md:hidden">
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {mobileMenuOpen && <div className="space-y-2 border-t border-white/[0.07] bg-[#101B20] px-5 py-4 md:hidden">
        <button type="button" onClick={() => handleNav('directory')} className="w-full rounded-xl border border-[#34464A] px-4 py-3 text-left text-sm font-semibold text-[#E4ECE9]">Find a service</button>
        <button type="button" onClick={() => handleNav('profile')} className="w-full rounded-xl bg-emerald-400 px-4 py-3 text-left text-sm font-bold text-[#06251D]">Become a provider</button>
        <div className="grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-3">
          {navItems.map((item) => <button key={item.id} type="button" onClick={() => handleNav(item.id)} className={`rounded-lg px-3 py-2.5 text-left text-xs font-medium ${activeTab === item.id ? 'bg-[#263A40] text-white' : 'text-[#9FB1AD] hover:bg-[#1B3036] hover:text-white'}`}>{item.label}</button>)}
        </div>
        {isSignedIn ? <button type="button" onClick={() => { onSignOut(); setMobileMenuOpen(false); }} className="w-full rounded-xl bg-[#263A40] px-4 py-3 text-sm font-semibold text-white">Sign out ({userName ? userName.split(' ')[0] : 'Account'})</button> : <button type="button" onClick={() => { onOpenSignIn(); setMobileMenuOpen(false); }} className="w-full px-4 py-2 text-sm font-medium text-[#9FB1AD]">Sign in</button>}
      </div>}
    </header>
  );
}
