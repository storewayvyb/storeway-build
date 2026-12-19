'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { login } from '@storeway/api-client';
import { afterLogin } from './postLogin';

// The web app (marketing site and onboarding) lives outside the vendor base path.
const WEB = (process.env.NEXT_PUBLIC_WEB_URL ?? '').replace(/\/+$/, '');

const friendly = (m: string) =>
  /internal server error|failed to fetch|request failed \(5/i.test(m) ? 'Something went wrong on our side. Please try again.' : m;

export function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      // router keeps the /vendor base path and the in-memory session
      router.replace(await afterLogin(params.get('next')));
    } catch (err) {
      setError(friendly(err instanceof Error ? err.message : 'Could not sign in'));
      setBusy(false);
    }
  };

  const field = 'mt-1 w-full rounded-lg border border-[#dbe8e0] bg-[#f2f7f3] px-3 py-2.5 text-[16px] text-[#0c2a1c] outline-none focus:border-[#00a878] focus:ring-2 focus:ring-[#00a878]/20';

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-sm px-5 pb-8 pt-6 text-[#0c2a1c]">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#027a5a]">Sign in</p>
      <h1 className="mt-1.5 text-2xl font-bold">Login</h1>
      <p className="mt-1.5 text-sm text-[#4d6a5c]">Enter your details to access your dashboard.</p>

      <label className="mt-6 block text-[13px] font-medium">
        Email
        <input className={field} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>

      <label className="mt-4 block text-[13px] font-medium">
        Password
        <span className="relative block">
          <input className={`${field} pr-12`} type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-[#4d6a5c]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
              {show && <path d="M3 3l18 18" />}
            </svg>
          </button>
        </span>
      </label>

      <div className="mt-2 text-right text-[13px]">
        <a href={`${WEB}/forgot-password`} className="font-medium text-[#1b4a35]">Forgot your password?</a>
      </div>

      {error && <p role="alert" className="mt-3 text-[13px] text-[#c62828]">{error}</p>}

      <button type="submit" disabled={busy}
        className="mt-4 w-full rounded-full bg-gradient-to-r from-[#027a5a] to-[#00a878] py-3 text-sm font-semibold text-white shadow-md shadow-[#00a878]/30 disabled:opacity-60">
        {busy ? 'Signing in…' : 'Login'}
      </button>

      <p className="mt-5 text-center text-[13px] text-[#4d6a5c]">
        Don&apos;t have an account?{' '}
        <a href={`${WEB}/start/onboarding/account`} className="font-bold text-[#1b4a35]">Register</a>
      </p>
      <p className="mt-8 text-center text-[11px] text-[#6b7f74]">2026 Copyright © Storeway</p>
    </form>
  );
}
