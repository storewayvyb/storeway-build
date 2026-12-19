'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { domains } from '@storeway/api-client';
import type { DomainRow } from '@storeway/api-client';
import { cls, ErrorList, Loading, StatusBadge } from '../common/ui';
import { reportError, useAsync } from '../common/useAsync';
import { useCan, useStore } from '../shell/store-context';

const STATUS_TEXT: Record<DomainRow['status'], string> = {
  pending: 'Waiting for the TXT record',
  verified: 'Ownership confirmed. Waiting for traffic',
  active: 'Connected',
};

export function DomainsView() {
  const store = useStore();
  const canManage = useCan('domains:manage');
  const { data, error, loading, reload } = useAsync(() => domains.list(store.id), [store.id]);
  const [hostname, setHostname] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const act = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key); setErrors([]);
    try { await fn(); reload(); } catch (e) { reportError(e, (m) => setErrors([m])); } finally { setBusy(null); }
  };

  const add = (e: FormEvent) => {
    e.preventDefault();
    void act('add', async () => { await domains.add(store.id, hostname); setHostname(''); });
  };

  if (loading && !data) return <Loading />;
  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return null;

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-xl font-semibold">Domains</h1>

      <section className={cls.card}>
        <div className="text-sm text-neutral-600">Your free address</div>
        <div className="font-medium">{data.defaultHost}</div>
      </section>

      {canManage && (
        <form onSubmit={add} className={`${cls.card} space-y-2`}>
          <h2 className="font-semibold">Connect your own domain</h2>
          <p className="text-sm text-neutral-500">Enter a domain you already own, like shop.mybrand.com or mybrand.com.</p>
          <div className="flex gap-2">
            <input className={cls.input} placeholder="shop.mybrand.com" value={hostname} onChange={(e) => setHostname(e.target.value)} />
            <button type="submit" className={cls.primary} disabled={busy === 'add' || !hostname.trim()}>Add domain</button>
          </div>
        </form>
      )}
      <ErrorList errors={errors} />

      {data.domains.map((d) => (
        <section key={d.id} className={`${cls.card} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-medium">{d.hostname}</span>{' '}
              <StatusBadge status={d.status} />
              {d.isPrimary && <span className="ml-2 rounded bg-neutral-900 px-2 py-0.5 text-xs text-white">Main address</span>}
            </div>
            {canManage && (
              <div className="flex gap-2">
                <button type="button" className={cls.btn} disabled={busy === d.id} onClick={() => act(d.id, () => domains.verify(store.id, d.id))}>
                  {busy === d.id ? 'Checking…' : 'Check now'}
                </button>
                {d.status === 'active' && !d.isPrimary && (
                  <button type="button" className={cls.btn} disabled={busy === d.id} onClick={() => act(d.id, () => domains.makePrimary(store.id, d.id))}>Make main address</button>
                )}
                <button
                  type="button" className={cls.danger} disabled={busy === d.id}
                  onClick={() => { if (window.confirm(`Remove ${d.hostname}? Visitors will no longer reach your store on it.`)) void act(d.id, () => domains.remove(store.id, d.id)); }}
                >
                  Remove
                </button>
              </div>
            )}
          </div>
          <p className="text-sm text-neutral-600">{STATUS_TEXT[d.status]}.{d.status === 'active' && (d.sslReady ? ' Secure (HTTPS) is on.' : ' Your security certificate is being issued.')}</p>
          {d.message && d.status !== 'active' && <p className="rounded bg-amber-50 p-2 text-sm text-amber-900">{d.message}</p>}

          {d.status !== 'active' && (
            <div className="space-y-2">
              <p className="text-sm">Add these records where you manage your domain (your registrar or DNS provider):</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr><th className={cls.th}>Type</th><th className={cls.th}>Host / Name</th><th className={cls.th}>Value</th></tr></thead>
                  <tbody className="divide-y">
                    {d.records.map((r, i) => (
                      <tr key={i}>
                        <td className={cls.td}>{r.type}</td>
                        <td className={cls.td}><code className="break-all">{r.host}</code></td>
                        <td className={cls.td}><code className="break-all">{r.value}</code>{r.note && <div className="text-xs text-neutral-500">{r.note}</div>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-neutral-500">
                DNS changes can take from a few minutes to a few hours. If you use Cloudflare, set the record to “DNS only”. We keep checking automatically.
              </p>
            </div>
          )}
          {d.lastCheckedAt && <p className="text-xs text-neutral-400">Last checked {new Date(d.lastCheckedAt).toLocaleString()}</p>}
        </section>
      ))}
      {data.domains.length === 0 && <p className="text-sm text-neutral-500">No custom domains yet.</p>}
    </div>
  );
}
