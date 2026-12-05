import React from 'react';
import { Bell, CalendarDays, Compass, CreditCard, Home, Sparkles, UserRound } from 'lucide-react';

export type ActiveTab = 'home' | 'directory' | 'onlineServices' | 'localServices' | 'bookings' | 'notifications' | 'payouts' | 'profile' | 'subscriptions';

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
  const navItems = [
    { id: 'home' as ActiveTab, label: 'Home', Icon: Home },
    { id: 'directory' as ActiveTab, label: 'Explore', Icon: Compass },
    { id: 'bookings' as ActiveTab, label: 'Bookings', Icon: CalendarDays },
    { id: 'subscriptions' as ActiveTab, label: 'Plans', Icon: CreditCard },
    { id: 'notifications' as ActiveTab, label: 'Activity', Icon: Bell },
    { id: 'profile' as ActiveTab, label: 'Profile', Icon: UserRound },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0B151A]/95 text-white backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <button type="button" onClick={() => onNavigate('home')} className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400 text-[#06251D]"><Sparkles className="h-5 w-5" /></span>
            <span className="font-display text-xl font-extrabold tracking-[-0.055em]">oryveka</span>
          </button>
          <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
            {navItems.map(({ id, label, Icon }) => (
              <button key={id} type="button" onClick={() => onNavigate(id)} aria-current={activeTab === id ? 'page' : undefined} className={`flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${activeTab === id ? 'bg-white/10 text-white' : 'text-[#9FB1AD] hover:bg-white/5 hover:text-white'}`}>
                <Icon className="h-4 w-4" />{label}
                {id === 'notifications' && unreadNotifications > 0 && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {isSignedIn ? (
              <button type="button" onClick={onSignOut} className="inline-flex rounded-full border border-white/15 px-3 py-2 text-[11px] font-semibold text-white hover:bg-white/10 sm:px-3.5 sm:text-xs">Sign out</button>
            ) : (
              <button type="button" onClick={onOpenSignIn} className="rounded-full bg-emerald-400 px-4 py-2.5 text-xs font-bold text-[#06251D] hover:bg-emerald-300">Sign in</button>
            )}
            <button type="button" onClick={() => onNavigate('profile')} className="hidden rounded-full border border-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/5 sm:inline-flex">{hasProfile ? 'My profile' : 'Become a provider'}</button>
          </div>
        </div>
      </header>

      <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#0B151A]/95 px-1 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-xl md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-6">
          {navItems.map(({ id, label, Icon }) => (
            <button key={id} type="button" onClick={() => onNavigate(id)} aria-label={label} aria-current={activeTab === id ? 'page' : undefined} className={`relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold transition-colors ${activeTab === id ? 'text-emerald-300' : 'text-[#829995]'}`}>
              <span className="relative">
                <Icon className={`h-[20px] w-[20px] ${activeTab === id ? 'stroke-[2.5]' : ''}`} />
                {id === 'notifications' && unreadNotifications > 0 && <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#0B151A]" />}
              </span>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}
