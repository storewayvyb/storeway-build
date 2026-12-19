import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { OnboardingProvider } from '@/features/merchant-onboarding/context';
import { Shell } from '@/features/merchant-onboarding/Shell';

export const metadata: Metadata = { title: 'Set up your store · Storeway', robots: { index: false } };

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <OnboardingProvider>
      <Shell>{children}</Shell>
    </OnboardingProvider>
  );
}
