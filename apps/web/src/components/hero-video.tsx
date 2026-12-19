'use client';
import { useEffect, useRef, useState } from 'react';

function youtubeId(u: string) {
  const m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  return m ? m[1] : null;
}

export default function HeroVideo({ src, poster }: { src: string; poster?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(true);
  const yt = youtubeId(src);
  useEffect(() => {
    if (yt) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { ref.current?.pause(); setPlaying(false); }
  }, [yt]);
  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) { v.play(); setPlaying(true); } else { v.pause(); setPlaying(false); }
  };
  return (
    <>
      <div className="vid" aria-hidden="true">
        {yt
          ? <iframe src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&mute=1&loop=1&playlist=${yt}&controls=0&playsinline=1&rel=0`} allow="autoplay; encrypted-media" title="Background video" tabIndex={-1} />
          : <video ref={ref} src={src} poster={poster || undefined} autoPlay muted loop playsInline preload="auto" />}
        <div className="shade" />
      </div>
      {!yt && <button type="button" className="vbtn" onClick={toggle} aria-label={playing ? 'Pause background video' : 'Play background video'}>{playing ? '❚❚' : '▶'}</button>}
    </>
  );
}
