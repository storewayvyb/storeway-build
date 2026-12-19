import { SetMetadata } from '@nestjs/common';
import type { Permission } from '@storeway/permissions';

export const PERMISSION_KEY = 'storeway:permission';

/** Which permission the member's role must have. Checked by StoreAccessGuard. */
export const RequirePermission = (permission: Permission) => SetMetadata(PERMISSION_KEY, permission);
