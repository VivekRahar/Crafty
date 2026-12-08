import React, { useState } from 'react';
import {
  ShieldCheck,
  Compass,
  Building2,
  BookmarkCheck,
  Award,
  ShieldAlert,
  Menu,
  X,
  UserRound,
  LogOut,
  ArrowUpRight,
} from 'lucide-react';
import { CraftyLogo } from '../common/CraftyLogo';

export function SidebarLayout({
  activePage,
  onNavigate,
  account,
  onSignOut,
  craftsCount,
  favoritesCount,
  historyCount,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { id: 'home', label: 'Verify Craft', icon: ShieldCheck },
    { id: 'library', label: 'Craft Library', icon: Compass, count: craftsCount || null },
    { id: 'artisans', label: 'Artisan Directory', icon: Building2 },
    {
      id: 'history',
      label: 'Saved & History',
      icon: BookmarkCheck,
      count: favoritesCount + historyCount > 0 ? favoritesCount + historyCount : null,
    },
    { id: 'certificate', label: 'Verify Certificate', icon: Award },
    { id: 'admin', label: 'Expert & Admin', icon: ShieldAlert },
  ];

  const handleNav = (id) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-black text-white">
      <div>
        <div className="flex items-center justify-between border-b border-neutral-800 px-5 py-5">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="text-left focus-visible:outline-none"
            aria-label="Crafty home"
          >
            <CraftyLogo size={40} tone="light" />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-900 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="mt-5 space-y-1 px-3" aria-label="Crafty sidebar navigation">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Menu
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              activePage === item.id || (activePage === 'detail' && item.id === 'library');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`group flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-neutral-900 text-sky-400 border-l-2 border-sky-400'
                    : 'text-neutral-300 hover:bg-neutral-900/70 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    size={17}
                    className={
                      isActive ? 'text-sky-400' : 'text-neutral-400 group-hover:text-sky-300'
                    }
                  />
                  <span>{item.label}</span>
                </span>
                {item.count !== null && item.count !== undefined && (
                  <span className="text-xs font-medium text-neutral-400">{item.count}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-neutral-800 p-4">
        {account ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-sky-500/20 text-xs font-bold text-sky-300">
                {account.name?.charAt(0)?.toUpperCase() || 'C'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{account.name}</p>
                <p className="truncate text-[11px] text-neutral-400">{account.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-rose-500/40 hover:text-rose-300"
            >
              <LogOut size={13} />
              Sign out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => handleNav('auth')}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-neutral-800 bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:border-sky-400 hover:bg-neutral-800"
          >
            <UserRound size={15} className="text-sky-400" />
            Sign in / Register
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="crafty-grid-bg flex min-h-screen text-slate-900">
      <aside className="hidden w-64 shrink-0 border-r border-neutral-800 bg-black lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-neutral-800 bg-black transition-transform duration-200 lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-sky-300 bg-sky-100/90 px-4 py-3 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-sky-300 bg-white p-2 text-slate-800 hover:bg-sky-50 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>
            <div className="lg:hidden">
              <CraftyLogo size={30} tone="dark" />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleNav('library')}
              className="hidden rounded-lg border border-sky-400 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-sky-50 sm:inline-flex"
            >
              Browse {craftsCount || 83} GI Crafts
            </button>
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
            >
              Check a Craft
              <ArrowUpRight size={14} />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-7 sm:px-8 lg:px-10">
          {children}
        </main>

        <footer className="border-t border-sky-300 bg-sky-100/80 px-5 py-4 sm:px-8">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-2 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-serif text-base font-bold text-slate-900">
              Crafty<span className="text-sky-600">.</span>
            </span>
            <span>Geographical Indication Craft Registry · India</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
