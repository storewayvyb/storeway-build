import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { prisma } from '@storeway/database';
import { can } from '@storeway/permissions';
import type { Permission, Role } from '@storeway/permissions';
import type { HttpRequest } from '../../../common/auth/http';
import { PERMISSION_KEY } from '../decorators/require-permission.decorator';

/**
 * Tenant isolation for every route with a :storeId param. Use after AuthGuard.
 * The user must be a member of that store, and their role must hold the required permission.
 * Non-members get 404 so store ids cannot be probed.
 */
@Injectable()
export class StoreAccessGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<HttpRequest>();
    const userId = req.user?.id;
    if (!userId) throw new UnauthorizedException();
    const storeId = req.params.storeId;
    if (!storeId) throw new ForbiddenException();

    const member = await prisma.storeMember.findUnique({ where: { storeId_userId: { storeId, userId } } });
    if (!member) throw new NotFoundException();

    const required = this.reflector.getAllAndOverride<Permission | undefined>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    // a route inside a store with no declared permission is denied: no silent open routes
    if (!required || !can(member.role, required)) throw new ForbiddenException();

    req.membership = { storeId, role: member.role as Role };
    return true;
  }
}
