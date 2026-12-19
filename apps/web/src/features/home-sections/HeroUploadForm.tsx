'use client';

import { useState } from 'react';
import './home.css';

export function HeroUploadForm({ currentVideo, currentPoster }: { currentVideo?: string; currentPoster?: string }) {
  const [token, setToken] = useState('');
  const [video, setVideo] = useState<File | null>(null);
  const [poster, setPoster] = useState<File | null>(null);
  const [pct, setPct] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  function send(method: 'POST' | 'DELETE', body?: FormData) {
    setBusy(true); setMsg(null); setPct(0);
    const x = new XMLHttpRequest();
    x.open(method, '/media/hero');
    x.setRequestHeader('Authorization', `Bearer ${token}`);
    x.upload.onprogress = (e) => e.lengthComputable && setPct(Math.round((e.loaded / e.total) * 100));
    x.onload = () => {
      const r = JSON.parse(x.responseText || '{}');
      setBusy(false);
      if (x.status < 300) { setMsg({ ok: true, text: method === 'POST' ? 'Saved. Reload the home page to see it.' : 'Removed. The hero will use the animated background.' }); setTimeout(() => location.reload(), 1200); }
      else setMsg({ ok: false, text: r.error || 'Upload failed.' });
    };
    x.onerror = () => { setBusy(false); setMsg({ ok: false, text: 'Network error. Try a smaller file.' }); };
    x.send(body);
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    if (video) fd.append('video', video);
    if (poster) fd.append('poster', poster);
    send('POST', fd);
  };

  return (
    <main className="up">
      <form className="up-card" onSubmit={submit}>
        <h1>Home hero <em>background video</em></h1>
        <p className="up-sub">MP4 (H.264) or WebM, up to 40 MB. Aim for 1080p, 10 to 20 seconds, no audio, under 8 MB so it loads fast on mobile data.</p>

        {(currentVideo || currentPoster) && (
          <div className="up-now">
            {currentVideo ? <video src={currentVideo} poster={currentPoster} muted loop playsInline autoPlay /> : <span>No video yet</span>}
            <small>Currently live</small>
          </div>
        )}

        <label>Upload token</label>
        <input className="up-in" type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="HERO_UPLOAD_TOKEN" autoComplete="off" required />
        <label>Video</label>
        <input className="up-in" type="file" accept="video/mp4,video/webm" onChange={(e) => setVideo(e.target.files?.[0] ?? null)} />
        <label>Poster image <small>(optional, shown while the video loads)</small></label>
        <input className="up-in" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPoster(e.target.files?.[0] ?? null)} />

        {busy && <div className="up-bar"><i style={{ width: `${pct}%` }} /></div>}
        {msg && <p className={msg.ok ? 'up-ok' : 'up-err'} role="status">{msg.text}</p>}

        <div className="up-row">
          <button className="hv-btn hv-gold" disabled={busy || !token || (!video && !poster)}>{busy ? `Uploading ${pct}%` : 'Upload'}</button>
          {(currentVideo || currentPoster) && <button type="button" className="up-del" disabled={busy || !token} onClick={() => send('DELETE')}>Remove video</button>}
        </div>
      </form>
    </main>
  );
}
