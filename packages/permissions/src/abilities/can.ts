import { ROLE_PERMISSIONS } from '../roles/roles';
import type { Permission, Role } from '../roles/roles';

/** Unknown or missing roles get nothing (deny by default). */
export function can(role: string | null | undefined, permission: Permission): boolean {
  if (!role || !Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role)) return false;
  return ROLE_PERMISSIONS[role as Role].includes(permission);
}
