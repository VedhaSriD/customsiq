'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { NAV_ITEMS } from './Sidebar';

export function Topbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <header className="bg-espresso text-sand md:hidden">
      <div className="flex items-center justify-between px-4 py-3">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded-md bg-flare font-serif text-sm font-bold text-sand-50"
            aria-hidden="true"
          >
            C
          </span>
          <span className="font-serif text-base font-bold text-sand-50">
            CustomsIQ
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-label="Toggle navigation menu"
          className="rounded-lg p-2 text-sand hover:bg-espresso-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <nav
          className="border-t border-espresso-700 px-3 py-3"
          aria-label="Mobile navigation"
        >
          <div className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${
                    active
                      ? 'border-l-4 border-flare bg-espresso-700 text-sand-50'
                      : 'text-sand hover:bg-espresso-700'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-espresso-700 pt-3">
            <span className="truncate text-xs text-espresso-300">
              {user?.email}
            </span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-sand hover:bg-espresso-700"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
