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
  activeTab,
  onNavigate,
  isSignedIn,
  hasProfile,
  unreadNotifications = 0,
  userName,
  onOpenSignIn,
  onSignOut,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'directory', label: 'Directory' },
    { id: 'bookings', label: 'My Bookings' },
    { id: 'notifications', label: unreadNotifications > 0 ? `Notifications (${unreadNotifications > 99 ? '99+' : unreadNotifications})` : 'Notifications' },
    { id: 'payouts', label: 'Seller Payouts' },
    { id: 'profile', label: hasProfile ? 'My Profile' : 'Become a Pro' },
    { id: 'subscriptions', label: 'Subscriptions' },
  ];

  const handleNav = (tab: ActiveTab) => {
    onNavigate(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-zinc-200">
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('directory')}
          className="font-display text-lg font-bold tracking-tight text-zinc-950 whitespace-nowrap shrink-0 hover:text-blue-700 transition-colors cursor-pointer"
        >
          Guildwork
        </button>

        {/* Zone 2: 4 single-line text nav links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  isActive
                    ? 'text-zinc-950 border-blue-700'
                    : 'text-zinc-600 border-transparent hover:text-zinc-950 hover:border-zinc-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {isSignedIn ? (
            <button
              type="button"
              onClick={onSignOut}
              aria-label={`Sign out ${userName ?? 'account'}`}
              className="hidden md:inline-flex items-center px-4 py-2 text-xs font-medium text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-lg hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out ({userName ? userName.split(' ')[0] : 'Account'})
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSignIn}
              className="hidden md:inline-flex items-center px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-zinc-700 hover:text-zinc-950 rounded-lg border border-zinc-200"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-zinc-200 bg-white px-6 py-4 space-y-2">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`block w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg ${
                  isActive ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-zinc-100">
            {isSignedIn ? (
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  setMobileMenuOpen(false);
                }}
                className="w-full px-4 py-2.5 text-sm font-medium text-zinc-900 bg-zinc-100 rounded-lg"
              >
                Sign Out ({userName ? userName.split(' ')[0] : 'Account'})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onOpenSignIn();
                  setMobileMenuOpen(false);
                }}
                className="w-full px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
