import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Shell } from '@/features/console/Shell';

export const metadata: Metadata = { title: 'Storeway Admin', robots: { index: false, follow: false } };

export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return <Shell>{children}</Shell>;
}
