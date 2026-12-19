import { Module } from '@nestjs/common';
import { DomainsModule } from '../domains/domains.module';
import { InventoryModule } from '../inventory/inventory.module';
import { OrdersModule } from '../orders/orders.module';
import { JobsController } from './controllers/jobs.controller';

@Module({ imports: [DomainsModule, InventoryModule, OrdersModule], controllers: [JobsController] })
export class PlatformAdminModule {}
