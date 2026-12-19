import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { ShopBaseProvider } from '@/features/shop/ShopBase';

export default async function TenantLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ tenant: string }>;
}) {
  const { tenant } = await params;
  const sent = (await headers()).get('x-sw-base');
  // set by the middleware on a store's own domain; anything unexpected falls back to the path form
  const base = sent !== null && /^(\/[a-z0-9-]+)?$/.test(sent) ? sent : `/${tenant}`;
  return <ShopBaseProvider base={base}>{children}</ShopBaseProvider>;
}
