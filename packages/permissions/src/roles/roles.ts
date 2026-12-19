export const ROLES = ['owner', 'admin', 'editor', 'support', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  'pages:read', 'pages:write', 'pages:publish',
  'themes:manage',
  'products:read', 'products:write',
  'inventory:read', 'inventory:write',
  'orders:read', 'orders:write',
  'settings:read', 'settings:write',
  'staff:manage',
  'billing:manage',
  'domains:manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const READ_ONLY: Permission[] = ['pages:read', 'products:read', 'inventory:read', 'orders:read', 'settings:read'];

/** Every store member has exactly one role. Only the owner can manage billing. */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: PERMISSIONS,
  admin: PERMISSIONS.filter((p) => p !== 'billing:manage'),
  editor: [...READ_ONLY, 'pages:write', 'pages:publish', 'themes:manage', 'products:write'],
  support: ['pages:read', 'products:read', 'inventory:read', 'orders:read', 'orders:write', 'settings:read'],
  viewer: READ_ONLY,
};
