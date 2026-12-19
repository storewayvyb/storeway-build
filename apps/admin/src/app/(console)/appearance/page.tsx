'use client';
import { useState } from 'react';

export default function Appearance() {
  const [key, setKey] = useState('');
  const [theme, setTheme] = useState('system');
  const [lock, setLock] = useState(false);
  const [msg, setMsg] = useState('');
  async function save() {
    const r = await fetch('/api/v1/site-settings', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-internal-key': key },
      body: JSON.stringify({ theme, lock }),
    });
    setMsg(r.ok ? 'Saved. The website updates within 30 seconds.' : 'Not saved. Check the admin key.');
  }
  return (
    <main style={{ padding: 24, maxWidth: 420 }}>
      <h1>Website appearance</h1>
      <p>Default theme for the public website.</p>
      <p><select value={theme} onChange={(e) => setTheme(e.target.value)}>
        <option value="system">System (follows each visitor)</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select></p>
      <p><label><input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} /> Force this theme (hide the visitor switch)</label></p>
      <p><input type="password" placeholder="Admin key" value={key} onChange={(e) => setKey(e.target.value)} /></p>
      <button type="button" onClick={save}>Save</button>
      <p>{msg}</p>
    </main>
  );
}
