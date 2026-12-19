'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { CategoryKey, ThemeKey } from './data';

export type OnboardingState = {
  firstName: string; lastName: string; phone: string; email: string; name: string; subdomain: string; cat: CategoryKey; sel: boolean[]; pay: Record<string, boolean>; theme: ThemeKey;
};
const INITIAL: OnboardingState = {
  firstName: '', lastName: '', phone: '', email: '', name: '', subdomain: '', cat: 'fashion', sel: [true, true, true, false], pay: { paystack: true, bank: true }, theme: 'savanna',
};
const KEY = 'sw-onboarding';

type Ctx = { password: string; setPassword: (v: string) => void; notice: string; setNotice: (v: string) => void; s: OnboardingState; set: (p: Partial<OnboardingState>) => void; bad: boolean; shake: () => void; reset: () => void };
const OnboardingCtx = createContext<Ctx | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<OnboardingState>(INITIAL);
  const [bad, setBad] = useState(false);
  const [password, setPassword] = useState(''); // memory only, never written to storage
  const [notice, setNotice] = useState('');
  const hydrated = useRef(false);

  // Keep answers when people refresh or press Back, but only for this browser tab.
  useEffect(() => {
    try { const raw = sessionStorage.getItem(KEY); if (raw) setS({ ...INITIAL, ...JSON.parse(raw) }); } catch { /* ignore */ }
    hydrated.current = true;
  }, []);
  useEffect(() => { if (hydrated.current) try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }, [s]);

  const set = useCallback((p: Partial<OnboardingState>) => setS((o) => ({ ...o, ...p })), []);
  const shake = useCallback(() => { setBad(true); setTimeout(() => setBad(false), 500); }, []);
  const reset = useCallback(() => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } setS(INITIAL); setPassword(''); }, []);
  return <OnboardingCtx.Provider value={{ s, set, bad, shake, reset, password, setPassword, notice, setNotice }}>{children}</OnboardingCtx.Provider>;
}

export function useOnboarding() {
  const c = useContext(OnboardingCtx);
  if (!c) throw new Error('useOnboarding must be used inside <OnboardingProvider>');
  return c;
}
