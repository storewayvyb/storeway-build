'use client';

import { useEffect, useId, useRef, useState } from 'react';

type Pt = [number, number];
/** Smooth curve through points (Catmull-Rom converted to Bezier). */
function smooth(p: Pt[]) {
  if (p.length < 2) return '';
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] ?? p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

export function Sparkline({ data, color = '#0f9d58' }: { data: number[]; color?: string }) {
  const id = useId();
  const min = Math.min(...data), max = Math.max(...data);
  const pts: Pt[] = data.map((v, i) => [(i / (data.length - 1)) * 100, 28 - ((v - min) / (max - min || 1)) * 24]);
  const line = smooth(pts);
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" width="100%" height="100%">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".3" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${line} L100 30 L0 30Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </svg>
  );
}

const axis = (v: number) => (v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : String(v));
function niceMax(v: number) {
  const pow = 10 ** Math.floor(Math.log10(v)), n = v / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

export function AreaChart({ values, labels, format }: { values: number[]; labels: string[]; format: (n: number) => string }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const n = values.length, max = niceMax(Math.max(...values));
  const i = hover ?? n - 1;
  const xy = (k: number): Pt => [(k / (n - 1)) * 100, 50 - (values[k] / max) * 48];
  const pts = values.map((_, k) => xy(k));
  const line = smooth(pts);
  const ticks = [1, 0.8, 0.6, 0.4, 0.2, 0].map((t) => axis(max * t));
  const xs = Array.from({ length: 5 }, (_, k) => labels[Math.round((k / 4) * (n - 1))]);
  const move = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    setHover(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))));
  };
  const [x, y] = xy(i);
  return (
    <div className="ad-chart">
      <div className="ad-yl">{ticks.map((t) => <span key={t}>{t}</span>)}</div>
      <div className="ad-plot" ref={box} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)}>
        <svg viewBox="0 0 100 50" preserveAspectRatio="none">
          <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0f9d58" stopOpacity=".38" /><stop offset="1" stopColor="#0f9d58" stopOpacity="0" /></linearGradient></defs>
          {[0, 10, 20, 30, 40, 50].map((g) => <line key={g} x1="0" x2="100" y1={g} y2={g} stroke="currentColor" strokeOpacity=".09" vectorEffect="non-scaling-stroke" />)}
          <path d={`${line} L100 50 L0 50Z`} fill={`url(#${id})`} />
          <path d={line} fill="none" stroke="#0f9d58" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <line x1={x} x2={x} y1={y} y2="50" stroke="#0f9d58" strokeOpacity=".35" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="ad-pt" style={{ left: `${x}%`, top: `${(y / 50) * 100}%` }} />
        <div className="ad-tip" style={{ left: `${Math.min(88, Math.max(12, x))}%`, top: `${(y / 50) * 100}%` }}>{format(values[i])}<small>{labels[i]}</small></div>
      </div>
      <div className="ad-xl">{xs.map((l, k) => <span key={k}>{l}</span>)}</div>
    </div>
  );
}

export function Donut({ parts, total }: { parts: { name: string; count: number; color: string }[]; total: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(t); }, []);
  const R = 42, C = 2 * Math.PI * R;
  let off = 0;
  return (
    <svg width="150" height="150" viewBox="0 0 100 100" role="img" aria-label={`${total} stores by plan`}>
      <circle cx="50" cy="50" r={R} fill="none" stroke="currentColor" strokeOpacity=".08" strokeWidth="13" />
      {parts.map((p) => {
        const len = (p.count / total) * C, el = (
          <circle key={p.name} cx="50" cy="50" r={R} fill="none" stroke={p.color} strokeWidth="13" strokeLinecap="butt" transform="rotate(-90 50 50)"
            strokeDasharray={`${on ? Math.max(0, len - 1.5) : 0} ${C}`} strokeDashoffset={-off} style={{ transition: 'stroke-dasharray 1.1s cubic-bezier(.2,.8,.2,1)' }} />
        );
        off += len; return el;
      })}
      <text x="50" y="52" textAnchor="middle" fontSize="19" fontWeight="800" fill="currentColor">{total}</text>
      <text x="50" y="63" textAnchor="middle" fontSize="7.5" fill="currentColor" opacity=".6">Total</text>
    </svg>
  );
}

export function CountUp({ to, format = (n: number) => Math.round(n).toLocaleString() }: { to: number; format?: (n: number) => string }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) { setV(to); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / 1100); setV(to * (1 - (1 - p) ** 3)); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{format(v)}</>;
}
