import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Heart,
  ShoppingBag,
  User as UserIcon,
  Menu,
  X,
  ShieldCheck,
  PackageSearch,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useApp, type ActivePage } from '../context/AppContext';

export const Navbar: React.FC = () => {
  const {
    page,
    navigate,
    user,
    wishlistIds,
    cartCount,
    setCartOpen,
    setAuthModalOpen,
    setSearchOpen,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks: Array<{ label: string; target: ActivePage }> = [
    { label: 'Explore Models', target: 'explore' },
    { label: 'Shop', target: 'shop' },
    { label: 'Custom Printing', target: 'custom-printing' },
    { label: 'Track Order', target: 'track' },
    { label: 'About', target: 'about' },
    { label: 'Contact', target: 'contact' },
  ];

  const handleNav = (target: ActivePage) => {
    setMobileOpen(false);
    navigate(target);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#101114]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <BrandLogo onClick={() => handleNav('home')} />

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary Navigation">
          {navLinks.map((item) => {
            const active = page === item.target;
            return (
              <button
                key={item.target}
                type="button"
                onClick={() => handleNav(item.target)}
                className={`relative py-1 text-sm font-medium tracking-wide transition-colors ${
                  active ? 'text-[#F6F5F2]' : 'text-[#A4A5AD] hover:text-[#F6F5F2]'
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nav-underline"
                    className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#FF7138]"
                  />
                )}
              </button>
            );
          })}
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                page === 'admin'
                  ? 'border-[#FF7138] bg-[#FF7138]/15 text-[#FF7138]'
                  : 'border-white/15 bg-white/5 text-[#E9E3D9] hover:border-[#FF7138]/60'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Owner Studio
            </button>
          )}
        </nav>

        {/* Action Icons */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#191B20] text-[#A4A5AD] transition hover:border-white/25 hover:text-[#F6F5F2]"
            aria-label="Search Models & Products"
            title="Search"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => handleNav('account')}
            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#191B20] text-[#A4A5AD] transition hover:border-white/25 hover:text-[#F6F5F2]"
            aria-label="Wishlist"
            title="Wishlist"
          >
            <Heart className="h-4 w-4" />
            {wishlistIds.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E9E3D9] px-1 text-[10px] font-bold text-[#101114]">
                {wishlistIds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#191B20] text-[#F6F5F2] transition hover:border-[#FF7138]/60"
            aria-label="Open Cart"
            title="Shopping Cart"
          >
            <ShoppingBag className="h-4 w-4" />
            {cartCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF7138] px-1 text-[10px] font-bold text-[#101114]">
                {cartCount}
              </span>
            )}
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => handleNav(user.role === 'admin' ? 'admin' : 'account')}
              className="hidden sm:inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#202229] px-3.5 py-2 text-xs font-semibold text-[#F6F5F2] transition hover:border-[#FF7138]/50"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FF7138] text-[10px] font-bold text-[#101114]">
                {user.full_name.charAt(0).toUpperCase()}
              </span>
              <span className="max-w-[110px] truncate">{user.full_name.split(' ')[0]}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#202229] px-4 py-2 text-xs font-semibold text-[#F6F5F2] transition hover:border-[#FF7138]"
            >
              <UserIcon className="h-3.5 w-3.5 text-[#FF7138]" />
              Login
            </button>
          )}

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#191B20] text-[#F6F5F2] lg:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-white/10 bg-[#191B20] lg:hidden"
          >
            <div className="space-y-1 px-4 py-4">
              {navLinks.map((item) => (
                <button
                  key={item.target}
                  type="button"
                  onClick={() => handleNav(item.target)}
                  className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition ${
                    page === item.target
                      ? 'bg-[#FF7138]/15 text-[#FF7138]'
                      : 'text-[#F6F5F2] hover:bg-white/5'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.target === 'custom-printing' && <Sparkles className="h-4 w-4 text-[#FF7138]" />}
                  {item.target === 'track' && <PackageSearch className="h-4 w-4 text-[#A4A5AD]" />}
                </button>
              ))}
              {user?.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => handleNav('admin')}
                  className="flex w-full items-center justify-between rounded-xl bg-[#FF7138]/15 px-4 py-3 text-sm font-semibold text-[#FF7138]"
                >
                  <span>Owner Studio Dashboard</span>
                  <ShieldCheck className="h-4 w-4" />
                </button>
              )}
              <div className="pt-2">
                {user ? (
                  <button
                    type="button"
                    onClick={() => handleNav('account')}
                    className="w-full rounded-xl border border-white/15 bg-[#202229] px-4 py-3 text-sm font-semibold text-[#F6F5F2]"
                  >
                    Account ({user.full_name})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setAuthModalOpen(true);
                    }}
                    className="w-full rounded-xl bg-[#FF7138] px-4 py-3 text-sm font-semibold text-[#101114]"
                  >
                    Sign In / Create Account
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
