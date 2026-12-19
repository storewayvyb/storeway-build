import { BadRequestException, Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../access-control/guards/auth.guard';
import { StoreAccessGuard } from '../../access-control/guards/store-access.guard';
import { RequirePermission } from '../../access-control/decorators/require-permission.decorator';
import type { HttpRequest } from '../../../common/auth/http';
import { InventoryService } from '../services/inventory.service';
import { validateAdjust } from '../validators/inventory.validators';

@Controller('stores/:storeId/inventory')
@UseGuards(AuthGuard, StoreAccessGuard)
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get('locations')
  @RequirePermission('inventory:read')
  locations(@Param('storeId') storeId: string) {
    return this.inventory.listLocations(storeId);
  }

  @Post('locations')
  @RequirePermission('inventory:write')
  createLocation(@Param('storeId') storeId: string, @Body() body: { name?: unknown }) {
    return this.inventory.createLocation(storeId, body?.name);
  }

  @Get('overview')
  @RequirePermission('inventory:read')
  overview(@Param('storeId') storeId: string, @Query() query: { page?: string; limit?: string; q?: string }) {
    return this.inventory.overview(storeId, query);
  }

  @Get('variants/:variantId/levels')
  @RequirePermission('inventory:read')
  levels(@Param('storeId') storeId: string, @Param('variantId') variantId: string) {
    return this.inventory.levelsForVariant(storeId, variantId);
  }

  @Post('variants/:variantId/adjust')
  @RequirePermission('inventory:write')
  adjust(@Param('storeId') storeId: string, @Param('variantId') variantId: string, @Body() body: unknown, @Req() req: HttpRequest) {
    const v = validateAdjust(body);
    if (!v.ok) throw new BadRequestException({ message: 'Invalid input', errors: v.errors });
    return this.inventory.adjust(storeId, variantId, v.value, req.user!.id);
  }

  @Get('movements')
  @RequirePermission('inventory:read')
  movements(@Param('storeId') storeId: string, @Query('variantId') variantId?: string, @Query('limit') limit?: string) {
    return this.inventory.listMovements(storeId, variantId, Number.parseInt(limit ?? '', 10) || 50);
  }
}
