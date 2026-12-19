import type { Permission, Role } from '@storeway/permissions';

/** The few request/response fields we use, so guards do not depend on Express types. */
export interface HttpRequest {
  headers: Record<string, string | string[] | undefined>;
  params: Record<string, string>;
  ip?: string;
  user?: { id: string };
  membership?: { storeId: string; role: Role };
}

export interface HttpResponse {
  setHeader(name: string, value: string | string[]): void;
}

export type { Permission, Role };
