'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthRequiredError } from '@storeway/api-client';

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

export function goToLogin() {
  window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
}

/** For button handlers: sends signed-out users to login, otherwise shows the message. */
export function reportError(e: unknown, show: (message: string) => void) {
  if (e instanceof AuthRequiredError) goToLogin();
  else show(errorMessage(e));
}

/** Loads data when the page opens or `deps` change. Call reload() after a change to refetch. */
export function useAsync<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    loadRef.current()
      .then((d) => { if (!cancelled) { setData(d); setLoading(false); } })
      .catch((e: unknown) => {
        if (cancelled) return;
        setLoading(false);
        reportError(e, setError);
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload };
}
