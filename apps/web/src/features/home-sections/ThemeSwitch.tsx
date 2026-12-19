'use client';

import { useEffect, useState } from 'react';
import './home.css';

type Mode = 'light' | 'system' | 'dark';
const KEY = 'sw-theme';

function apply(m: Mode) {
  const d = document.documentElement;
  const dark = m === 'dark' || (m === 'system' && matchMedia('(prefers-color-scheme:dark)').matches);
  d.dataset.theme = dark ? 'dark' : 'light';
  d.dataset.mode = m;
}

/** Follows the default (and optional lock) the admin sets in Appearance. */
export function ThemeSwitch() {
  const [mode, setMode] = useState<Mode>('system');
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    const d = document.documentElement;
    const def = (d.dataset.default as Mode) || 'system';
    const lock = d.dataset.lock === '1';
    setLocked(lock);
    const current = () => (lock ? def : ((localStorage.getItem(KEY) as Mode) || def));
    const saved = current();
    setMode(saved); apply(saved);
    const mq = matchMedia('(prefers-color-scheme:dark)');
    const on = () => current() === 'system' && apply('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  if (locked) return null;
  const pick = (m: Mode) => { setMode(m); localStorage.setItem(KEY, m); apply(m); };
  const items: [Mode, string, string][] = [['light', '☀', 'Light theme'], ['system', '⚙', 'Match device'], ['dark', '☾', 'Dark theme']];
  return (
    <div className="ts" role="radiogroup" aria-label="Theme">
      <i className="ts-pill" style={{ transform: `translateX(${items.findIndex((x) => x[0] === mode) * 100}%)` }} />
      {items.map(([m, ic, label]) => (
        <button key={m} role="radio" aria-checked={mode === m} aria-label={label} title={label} onClick={() => pick(m)}>{ic}</button>
      ))}
    </div>
  );
}
