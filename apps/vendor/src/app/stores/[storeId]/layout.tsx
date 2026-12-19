import type { ReactNode } from 'react';
import { StoreShell } from '@/features/shell/StoreShell';

export default async function StoreLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ storeId: string }>;
}) {
  const { storeId } = await params;
  return <StoreShell storeId={storeId}>{children}</StoreShell>;
}
