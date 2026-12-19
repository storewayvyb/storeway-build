import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../access-control/guards/auth.guard';
import { StoreAccessGuard } from '../../access-control/guards/store-access.guard';
import { RequirePermission } from '../../access-control/decorators/require-permission.decorator';
import type { HttpRequest } from '../../../common/auth/http';
import { OrdersService } from '../services/orders.service';

@Controller('stores/:storeId/orders')
@UseGuards(AuthGuard, StoreAccessGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @RequirePermission('orders:read')
  list(@Param('storeId') storeId: string, @Query() query: { page?: string; limit?: string; status?: string; q?: string }) {
    return this.orders.list(storeId, query);
  }

  @Get(':orderId')
  @RequirePermission('orders:read')
  get(@Param('storeId') storeId: string, @Param('orderId') orderId: string) {
    return this.orders.get(storeId, orderId);
  }

  @Post(':orderId/mark-paid')
  @RequirePermission('orders:write')
  markPaid(@Param('storeId') storeId: string, @Param('orderId') orderId: string, @Req() req: HttpRequest) {
    return this.orders.markPaid(storeId, orderId, req.user!.id);
  }

  @Post(':orderId/fulfill')
  @RequirePermission('orders:write')
  fulfill(@Param('storeId') storeId: string, @Param('orderId') orderId: string, @Req() req: HttpRequest) {
    return this.orders.fulfill(storeId, orderId, req.user!.id);
  }

  @Post(':orderId/deliver')
  @RequirePermission('orders:write')
  deliver(@Param('storeId') storeId: string, @Param('orderId') orderId: string, @Req() req: HttpRequest) {
    return this.orders.deliver(storeId, orderId, req.user!.id);
  }

  @Post(':orderId/cancel')
  @RequirePermission('orders:write')
  cancel(@Param('storeId') storeId: string, @Param('orderId') orderId: string, @Body() body: { reason?: unknown }, @Req() req: HttpRequest) {
    const reason = typeof body?.reason === 'string' ? body.reason.trim() : undefined;
    return this.orders.cancel(storeId, orderId, reason, req.user!.id);
  }
}
