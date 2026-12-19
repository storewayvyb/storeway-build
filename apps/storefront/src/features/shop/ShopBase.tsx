'use client';

import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

// "" on a store's own domain (links look like /cart), "/demo" when the store is chosen by the path.
const Ctx = createContext('');

export function ShopBaseProvider({ base, children }: { base: string; children: ReactNode }) {
  return <Ctx.Provider value={base}>{children}</Ctx.Provider>;
}

export const useShopBase = () => useContext(Ctx);
