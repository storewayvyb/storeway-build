'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { logout, stores } from '@storeway/api-client';
import { Loading } from '../common/ui';
import { useAsync } from '../common/useAsync';
import { StoreProvider } from './store-context';

const NAV = [
  { href: 'orders', label: 'Orders' },
  { href: 'products', label: 'Products' },
  { href: 'collections', label: 'Collections' },
  { href: 'inventory', label: 'Inventory' },
  { href: 'domains', label: 'Domains' },
  { href: 'settings', label: 'Settings' },
];

export function StoreShell({ storeId, children }: { storeId: string; children: ReactNode }) {
  const pathname = usePathname();
  const { data: list, error, loading } = useAsync(() => stores.list(), []);
  const store = list?.find((s) => s.id === storeId);

  if (loading) return <Loading />;
  if (error) return <p className="p-6 text-red-600">{error}</p>;
  if (!store) {
    return (
      <p className="p-6">
        Store not found. <Link className="text-blue-600 underline" href="/stores">Back to your stores</Link>
      </p>
    );
  }

  return (
    <StoreProvider value={store}>
      <div className="flex min-h-screen bg-neutral-100 text-neutral-900">
        <aside className="w-56 shrink-0 border-r bg-white p-4">
          <div className="mb-6">
            <div className="font-semibold">{store.name}</div>
            <div className="text-xs text-neutral-500">{store.subdomain} · {store.role}</div>
          </div>
          <nav className="space-y-1 text-sm">
            {NAV.map((n) => {
              const href = `/stores/${storeId}/${n.href}`;
              const active = pathname.startsWith(href);
              return (
                <Link key={n.href} href={href} className={`block rounded px-3 py-2 ${active ? 'bg-blue-50 font-semibold text-blue-700' : 'hover:bg-neutral-100'}`}>
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-8 space-y-2 text-sm">
            <Link href="/stores" className="block text-neutral-600 hover:underline">All stores</Link>
            <button
              type="button"
              className="text-neutral-600 hover:underline"
              onClick={async () => { await logout(); window.location.assign('/login'); }}
            >
              Sign out
            </button>
          </div>
        </aside>
        <main key={pathname} className="min-w-0 flex-1 p-6" style={{ animation: 'swIn .4s ease-out both' }}>{children}</main>
      </div>
    </StoreProvider>
  );
}
