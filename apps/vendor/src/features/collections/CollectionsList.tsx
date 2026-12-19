'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { collections } from '@storeway/api-client';
import { cls, ErrorList, Loading } from '../common/ui';
import { reportError, useAsync } from '../common/useAsync';
import { useCan, useStore } from '../shell/store-context';

export function CollectionsList() {
  const store = useStore();
  const canWrite = useCan('products:write');
  const { data, error, loading, reload } = useAsync(() => collections.list(store.id), [store.id]);
  const [title, setTitle] = useState('');
  const [errors, setErrors] = useState<string[]>([]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setErrors([]);
    try {
      await collections.create(store.id, { title: title.trim() });
      setTitle('');
      reload();
    } catch (err) {
      reportError(err, (m) => setErrors([m]));
    }
  };

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-xl font-semibold">Collections</h1>
      <p className="text-sm text-neutral-500">A collection groups products. Show one on a page with the Product grid component: set its collection to the handle shown below.</p>
      {canWrite && (
        <form onSubmit={create} className="flex gap-2">
          <input className={cls.input} placeholder="New collection title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <button type="submit" className={cls.primary}>Create</button>
        </form>
      )}
      <ErrorList errors={errors} />
      {loading && <Loading />}
      {error && <p className="text-red-600">{error}</p>}
      <ul className="divide-y rounded border bg-white">
        {data?.map((c) => (
          <li key={c.id}>
            <Link href={`/stores/${store.id}/collections/${c.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-neutral-50">
              <span><span className="font-medium">{c.title}</span> <span className="text-xs text-neutral-500">handle: {c.handle}</span></span>
              <span className="text-sm text-neutral-500">{c.productCount} products · {c.published ? 'Published' : 'Hidden'}</span>
            </Link>
          </li>
        ))}
        {data && data.length === 0 && <li className="px-4 py-3 text-sm text-neutral-500">No collections yet.</li>}
      </ul>
    </div>
  );
}
