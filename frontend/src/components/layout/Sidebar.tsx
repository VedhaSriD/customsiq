'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  FilePlus2,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Shield,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export const NAV_ITEMS = [
  { href: '/dashboard', label: 'Documents', icon: LayoutDashboard },
  { href: '/documents/new', label: 'Upload Invoice', icon: FilePlus2 },
  { href: '/batch', label: 'Batch CSV', icon: FileSpreadsheet },
  { href: '/usage', label: 'Usage', icon: BarChart3 },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside
      className="hidden w-64 shrink-0 flex-col justify-between bg-espresso text-sand md:flex"
      aria-label="Primary navigation"
    >
      <div>
        <div className="flex items-center gap-2.5 border-b border-espresso-700 px-5 py-5">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-flare font-serif text-base font-bold text-sand-50"
            aria-hidden="true"
          >
            C
          </span>
          <div>
            <p className="font-serif text-lg font-bold leading-none text-sand-50">
              CustomsIQ
            </p>
            <p className="mt-1 text-xs text-espresso-300">HS Decision Support</p>
          </div>
        </div>

        <nav className="space-y-1 px-3 py-4">
          {[
            ...NAV_ITEMS,
            ...(user?.role === 'admin'
              ? [{ href: '/admin', label: 'Admin', icon: Shield }]
              : []),
          ].map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href === '/dashboard' &&
                pathname.startsWith('/documents/') &&
                pathname !== '/documents/new');

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg border-l-4 px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare ${
                  active
                    ? 'border-flare bg-espresso-700 text-sand-50'
                    : 'border-transparent text-sand hover:bg-espresso-700/70'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-espresso-700 p-4">
        {user && (
          <div className="mb-3">
            <p className="truncate text-sm font-medium text-sand-50">
              {user.name}
            </p>
            <p className="truncate text-xs text-espresso-300">{user.email}</p>
          </div>
        )}
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-2 rounded-lg border border-espresso-700 px-3 py-2 text-xs font-medium text-sand transition-colors hover:bg-espresso-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
