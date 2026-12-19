'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { collections, products } from '@storeway/api-client';
import type { CollectionDetail } from '@storeway/api-client';
import { cls, ErrorList, Field, Loading } from '../common/ui';
import { reportError, useAsync } from '../common/useAsync';
import { useCan, useStore } from '../shell/store-context';

interface Picked { id: string; title: string }

export function CollectionEditor({ collectionId }: { collectionId: string }) {
  const store = useStore();
  const { data, error, loading, reload } = useAsync(() => collections.get(store.id, collectionId), [store.id, collectionId]);
  if (loading && !data) return <Loading />;
  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return null;
  return <Form collection={data} reload={reload} />;
}

function Form({ collection, reload }: { collection: CollectionDetail; reload: () => void }) {
  const store = useStore();
  const router = useRouter();
  const canWrite = useCan('products:write');
  const [title, setTitle] = useState(collection.title);
  const [description, setDescription] = useState(collection.description ?? '');
  const [published, setPublished] = useState(collection.published);
  const [picked, setPicked] = useState<Picked[]>(collection.products.map((p) => ({ id: p.id, title: p.title })));
  const [q, setQ] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const search = useAsync(() => products.list(store.id, { q, limit: 20, status: 'active' }), [store.id, q]);
  const pickedIds = new Set(picked.map((p) => p.id));

  useEffect(() => { setPicked(collection.products.map((p) => ({ id: p.id, title: p.title }))); }, [collection]);

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= picked.length) return;
    const next = [...picked];
    [next[i], next[j]] = [next[j], next[i]];
    setPicked(next);
  };

  const save = async () => {
    if (!title.trim()) return setErrors(['Enter a title']);
    setBusy(true); setErrors([]); setSaved(false);
    try {
      await collections.update(store.id, collection.id, { title: title.trim(), description: description.trim() || null, published });
      await collections.setProducts(store.id, collection.id, picked.map((p) => p.id));
      setSaved(true);
      reload();
    } catch (e) {
      reportError(e, (m) => setErrors([m]));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this collection? The products themselves are kept.')) return;
    try {
      await collections.remove(store.id, collection.id);
      router.push(`/stores/${store.id}/collections`);
    } catch (e) {
      reportError(e, (m) => setErrors([m]));
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{collection.title}</h1>
        {canWrite && <button type="button" className={cls.danger} onClick={remove}>Delete</button>}
      </div>
      <section className={`${cls.card} space-y-3`}>
        <Field label="Title"><input className={cls.input} disabled={!canWrite} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Description"><textarea className={cls.input} rows={3} disabled={!canWrite} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={!canWrite} checked={published} onChange={(e) => setPublished(e.target.checked)} /> Published (visible on the store)</label>
        <p className="text-xs text-neutral-500">Handle for the Product grid component: <code>{collection.handle}</code></p>
      </section>

      <div className="grid grid-cols-2 gap-4">
        <section className={`${cls.card} space-y-2`}>
          <h2 className="font-semibold">In this collection ({picked.length})</h2>
          <ul className="divide-y text-sm">
            {picked.map((p, i) => (
              <li key={p.id} className="flex items-center justify-between py-1.5">
                <span>{p.title}</span>
                {canWrite && (
                  <span className="flex gap-1">
                    <button type="button" className={cls.btn} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                    <button type="button" className={cls.btn} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                    <button type="button" className={cls.btn} onClick={() => setPicked(picked.filter((x) => x.id !== p.id))}>Remove</button>
                  </span>
                )}
              </li>
            ))}
            {picked.length === 0 && <li className="py-2 text-neutral-500">No products yet.</li>}
          </ul>
        </section>
        {canWrite && (
          <section className={`${cls.card} space-y-2`}>
            <h2 className="font-semibold">Add products</h2>
            <input className={cls.input} placeholder="Search active products" value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="divide-y text-sm">
              {search.data?.items.filter((p) => !pickedIds.has(p.id)).map((p) => (
                <li key={p.id} className="flex items-center justify-between py-1.5">
                  <span>{p.title}</span>
                  <button type="button" className={cls.btn} onClick={() => setPicked([...picked, { id: p.id, title: p.title }])}>Add</button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <ErrorList errors={errors} />
      {canWrite && (
        <div className="flex items-center gap-3">
          <button type="button" className={cls.primary} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
          {saved && <span className="text-sm text-green-700">Saved</span>}
        </div>
      )}
    </div>
  );
}
