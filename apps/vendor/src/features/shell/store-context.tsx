'use client';

import { createContext, useContext } from 'react';
import type { StoreSummary } from '@storeway/api-client';
import { can } from '@storeway/permissions';
import type { Permission } from '@storeway/permissions';

const Ctx = createContext<StoreSummary | null>(null);

export const StoreProvider = Ctx.Provider;

export function useStore(): StoreSummary {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider is missing');
  return s;
}

/** Hides buttons the member's role cannot use. The API enforces the same rule. */
export function useCan(permission: Permission): boolean {
  return can(useStore().role, permission);
}
