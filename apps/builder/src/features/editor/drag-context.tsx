'use client';

import { createContext, useContext, useRef } from 'react';
import type { MutableRefObject, ReactNode } from 'react';
import type { DragPayload } from '@/engine/editor';

// dataTransfer cannot be read during dragover, so the current drag lives in a ref instead.
const Ctx = createContext<MutableRefObject<DragPayload | null> | null>(null);

export function DragProvider({ children }: { children: ReactNode }) {
  const ref = useRef<DragPayload | null>(null);
  return <Ctx.Provider value={ref}>{children}</Ctx.Provider>;
}

export function useDrag() {
  const ref = useContext(Ctx);
  if (!ref) throw new Error('DragProvider is missing');
  return ref;
}
