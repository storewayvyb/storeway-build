# Authentication and access control

- Passwords: scrypt with a random salt. Login checks take the same time whether or not the account exists.
- Lockout: 5 wrong passwords lock the account for 15 minutes. Login and register are also rate limited per IP.
- Access token: HS256 JWT, 15 minutes, held in memory by the app. Signing secret must be 32+ characters.
- Refresh token: random, 30 days, stored hashed, sent only as an HttpOnly cookie on /v1/auth. Rotated on every use.
  Reusing an old token revokes all of that user's sessions.
- Tenancy: every /stores/:storeId/... route runs AuthGuard then StoreAccessGuard. The caller must be a member of
  that store, and their role must hold the permission declared with @RequirePermission. Routes without a declared
  permission are denied. Non-members get 404.
- Roles: owner, admin, editor, support, viewer (see packages/permissions).

Not done yet: email verification, password reset, MFA, invitations, disabling users, cleanup of expired refresh tokens.
