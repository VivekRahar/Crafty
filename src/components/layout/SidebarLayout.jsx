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
  Sparkles,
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
    { id: 'home', label: 'Verify Craft', icon: ShieldCheck, badge: 'Check' },
    { id: 'library', label: 'Craft Library', icon: Compass, badge: craftsCount ? `${craftsCount}` : null },
    { id: 'artisans', label: 'Artisan Directory', icon: Building2 },
    {
      id: 'history',
      label: 'Saved & History',
      icon: BookmarkCheck,
      badge: favoritesCount + historyCount > 0 ? `${favoritesCount + historyCount}` : null,
    },
    { id: 'certificate', label: 'Verify Certificate', icon: Award },
    { id: 'admin', label: 'Expert & Admin', icon: ShieldAlert },
  ];

  const handleNav = (id) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#051218] text-[#e7f4f6]">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-[#143d46] px-5 py-5">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="text-left focus-visible:outline-none"
            aria-label="Crafty home"
          >
            <CraftyLogo size={42} subtitle="ODOP & GI Craft Guide" />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-[#87b0b9] hover:bg-[#0d2d37] hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="mt-5 space-y-1 px-3" aria-label="Crafty sidebar navigation">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#64919b]">
            Navigation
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
                className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'border border-teal-400/40 bg-gradient-to-r from-[#103d49] to-[#0d3834] text-[#f4fbfc] shadow-sm'
                    : 'border border-transparent text-[#98bfc7] hover:border-[#194c56] hover:bg-[#0a262e] hover:text-[#eef9fa]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    size={17}
                    className={
                      isActive ? 'text-sky-300' : 'text-[#67969e] group-hover:text-teal-300'
                    }
                  />
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isActive
                        ? 'bg-sky-400/20 text-sky-200'
                        : 'bg-[#0e3038] text-[#8ab4bd]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quick Action Box */}
        <div className="mx-4 mt-5 rounded-2xl border border-[#1b5059] bg-gradient-to-br from-[#0d333d] to-[#082224] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
            <Sparkles size={14} className="text-teal-300" />
            <span>ODOP GI Registry</span>
          </div>
          <p className="mt-1.5 text-xs leading-5 text-[#9bc2c8]">
            Upload Pashmina, Banarasi silk, pottery, or handloom photos to compare visual details
            with GI records.
          </p>
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-teal-400 to-sky-400 px-3 py-2 text-xs font-bold text-[#05181e] transition hover:brightness-105"
          >
            Check a Craft
            <ArrowUpRight size={14} />
          </button>
        </div>
      </div>

      {/* Bottom Account Section */}
      <div className="border-t border-[#143d46] p-4">
        {account ? (
          <div className="rounded-xl border border-[#1a4a54] bg-[#092128] p-3">
            <div className="flex items-center gap-2.5">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sky-500/30 to-teal-500/30 text-sm font-bold text-teal-200">
                {account.name?.charAt(0)?.toUpperCase() || 'C'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#f1fafb]">{account.name}</p>
                <p className="truncate text-[11px] text-[#7ca6af]">{account.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#205760] bg-[#0c2d35] py-1.5 text-xs font-medium text-[#b9dce1] transition hover:border-rose-400/40 hover:bg-rose-950/40 hover:text-rose-200"
            >
              <LogOut size={13} />
              Sign out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => handleNav('auth')}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#205963] bg-[#0b2a33] px-4 py-2.5 text-xs font-semibold text-[#eaf7f9] transition hover:border-sky-400/60 hover:bg-[#103842]"
          >
            <UserRound size={15} className="text-sky-300" />
            Sign in / Register
          </button>
        )}
        <p className="mt-3 text-center text-[10px] text-[#59838d]">
          Crafty · ODOP &amp; GI Reference Platform
        </p>
      </div>
    </div>
  );

  return (
    <div className="crafty-grid-bg flex min-h-screen text-[#e7f4f6]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-72 shrink-0 border-r border-[#143d46] lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Slide-Over Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 border-r border-[#143d46] transition-transform duration-200 lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Right Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#143d46] bg-[#06161d]/90 px-4 py-3.5 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-[#1a4953] bg-[#0b2730] p-2 text-[#c8e7eb] hover:bg-[#123a44] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>
            <div className="lg:hidden">
              <CraftyLogo size={32} subtitle="" />
            </div>
            <div className="hidden lg:block">
              <p className="text-xs font-medium text-[#7da6af]">
                Crafty · Indian Handicraft Authenticity &amp; ODOP Reference
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleNav('library')}
              className="hidden rounded-full border border-[#1d5059] bg-[#0a262e] px-3.5 py-1.5 text-xs font-medium text-[#b9dce1] transition hover:border-teal-400/50 hover:text-white sm:inline-flex"
            >
              Browse {craftsCount || 82} GI Crafts
            </button>
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-teal-400 to-sky-400 px-4 py-1.5 text-xs font-bold text-[#05181e] transition hover:brightness-105"
            >
              Check a Craft
              <ArrowUpRight size={14} />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-7 sm:px-8 lg:px-10">
          {children}
        </main>

        <footer className="border-t border-[#143b44] bg-[#051218]/85 px-5 py-5 sm:px-8">
          <div className="mx-auto flex max-w-[1240px] flex-col gap-2 text-xs text-[#709aa2] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="font-serif text-base font-bold text-[#eef8fa]">
                Crafty<span className="text-[#38bdf8]">.</span>
              </span>
              <span>· India&apos;s ODOP &amp; GI Craft Reference</span>
            </div>
            <p>
              Visual checks provide educational indicators only — confirm official status with the
              IP India GI Registry.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
