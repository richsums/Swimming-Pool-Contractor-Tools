'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

const NAV = [
  { href: '/', label: 'Dashboard', icon: '◈' },
  { href: '/profile', label: 'Income', icon: '$' },
  { href: '/expenses', label: 'Expenses', icon: '≡' },
  { href: '/mortgage', label: 'Mortgage & Home', icon: '⌂' },
  { href: '/heloc', label: 'HELOC Calculator', icon: '%' },
  { href: '/velocity', label: 'Velocity Simulator', icon: '➤' },
  { href: '/scenarios', label: 'Scenarios', icon: '⇄' },
  { href: '/reports', label: 'Reports & Export', icon: '⎙' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen">
      {/* Mobile top bar */}
      <header className="no-print fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-3 border-b px-4 md:hidden"
        style={{ background: 'var(--surface)', borderColor: 'var(--hairline)' }}>
        <button
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="rounded-md border px-3 py-1.5 text-sm"
          style={{ borderColor: 'var(--hairline)' }}
        >
          ☰
        </button>
        <span className="text-sm font-semibold">Velocity Banking Planner</span>
      </header>

      {/* Sidebar */}
      <nav
        aria-label="Main navigation"
        className={`no-print fixed z-30 flex h-full w-60 flex-col border-r pt-16 transition-transform md:static md:translate-x-0 md:pt-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ background: 'var(--surface)', borderColor: 'var(--hairline)' }}
      >
        <div className="hidden px-5 py-5 md:block">
          <p className="text-base font-bold leading-tight">Velocity Banking</p>
          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            & First-Lien HELOC Planner
          </p>
        </div>
        <ul className="flex-1 space-y-1 px-3">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
                    active ? 'font-semibold' : ''
                  }`}
                  style={{
                    background: active ? 'var(--page)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--ink-secondary)',
                  }}
                >
                  <span aria-hidden="true" className="w-4 text-center">
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="px-5 pb-5 text-[11px] leading-snug" style={{ color: 'var(--ink-muted)' }}>
          Educational modeling only — not financial, lending, or tax advice.
        </p>
      </nav>

      {/* Backdrop for mobile nav */}
      {open && (
        <button
          aria-label="Close navigation"
          className="no-print fixed inset-0 z-20 bg-black/40 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <main className="min-w-0 flex-1 px-4 pb-16 pt-20 md:px-8 md:pt-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
