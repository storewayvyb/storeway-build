'use client';

import { useEffect, useRef, useState } from 'react';

export function HeroBackdrop({ src, poster }: { src?: string; poster?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const manualPause = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    // Play only while visible, and never for people who asked for less motion or less data.
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !reduce && !save && !manualPause.current) el.play().catch(() => {});
      else el.pause();
    }, { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, [src]);

  const toggle = () => {
    const el = ref.current; if (!el) return;
    if (el.paused) { manualPause.current = false; el.play().catch(() => {}); }
    else { manualPause.current = true; el.pause(); }
  };

  return (
    <>
      <div className="hv-media" aria-hidden="true">
        <div className="hv-mesh"><i /><i /><i /></div>
        {src && (
          <video ref={ref} className={ready ? 'on' : ''} src={src} poster={poster} muted loop playsInline preload="metadata"
            onCanPlay={() => setReady(true)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
        )}
      </div>
      {src && (
        <button className="hv-pp" onClick={toggle} aria-label={playing ? 'Pause background video' : 'Play background video'}>
          {playing ? <svg width="14" height="14" viewBox="0 0 14 14"><rect x="2" y="1" width="3.5" height="12" rx="1" fill="currentColor" /><rect x="8.5" y="1" width="3.5" height="12" rx="1" fill="currentColor" /></svg>
            : <svg width="14" height="14" viewBox="0 0 14 14"><path d="M3 1.5v11l9-5.5z" fill="currentColor" /></svg>}
        </button>
      )}
    </>
  );
}
