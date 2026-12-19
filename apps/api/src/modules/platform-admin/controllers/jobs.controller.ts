import { Controller, Headers, Post } from '@nestjs/common';
import { assertInternalKey } from '../../../common/auth/internal-guard';
import { DomainsService } from '../../domains/services/domains.service';
import { InventoryService } from '../../inventory/services/inventory.service';
import { OrdersService } from '../../orders/services/orders.service';

/** Housekeeping the scheduler triggers. Each call is safe to repeat and safe to run on several instances. */
@Controller('internal/jobs')
export class JobsController {
  constructor(
    private readonly orders: OrdersService,
    private readonly inventory: InventoryService,
    private readonly domains: DomainsService,
  ) {}

  @Post('orders-expire')
  async ordersExpire(@Headers('x-internal-key') key?: string) {
    assertInternalKey(key);
    return { expired: await this.orders.expireStale(100) };
  }

  @Post('inventory-release')
  async inventoryRelease(@Headers('x-internal-key') key?: string) {
    assertInternalKey(key);
    return { released: await this.inventory.releaseExpired(200) };
  }

  @Post('domains-recheck')
  async domainsRecheck(@Headers('x-internal-key') key?: string) {
    assertInternalKey(key);
    return this.domains.recheck(25);
  }
}
