import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AuthGuard } from '../../access-control/guards/auth.guard';
import { StoreAccessGuard } from '../../access-control/guards/store-access.guard';
import { RequirePermission } from '../../access-control/decorators/require-permission.decorator';
import { DomainsService } from '../services/domains.service';

@Controller('stores/:storeId/domains')
@UseGuards(AuthGuard, StoreAccessGuard, ThrottlerGuard)
export class DomainsController {
  constructor(private readonly domains: DomainsService) {}

  @Get()
  @RequirePermission('settings:read')
  list(@Param('storeId') storeId: string) {
    return this.domains.list(storeId);
  }

  @Post()
  @RequirePermission('domains:manage')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  add(@Param('storeId') storeId: string, @Body() body: { hostname?: unknown }) {
    return this.domains.add(storeId, body?.hostname);
  }

  // every check makes DNS lookups, so it is limited per caller
  @Post(':domainId/verify')
  @RequirePermission('domains:manage')
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  verify(@Param('storeId') storeId: string, @Param('domainId') domainId: string) {
    return this.domains.verify(storeId, domainId);
  }

  @Post(':domainId/primary')
  @RequirePermission('domains:manage')
  setPrimary(@Param('storeId') storeId: string, @Param('domainId') domainId: string) {
    return this.domains.setPrimary(storeId, domainId);
  }

  @Delete(':domainId')
  @RequirePermission('domains:manage')
  remove(@Param('storeId') storeId: string, @Param('domainId') domainId: string) {
    return this.domains.remove(storeId, domainId);
  }
}
