import { BadRequestException, Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../access-control/guards/auth.guard';
import { StoreAccessGuard } from '../../access-control/guards/store-access.guard';
import { RequirePermission } from '../../access-control/decorators/require-permission.decorator';
import { validateCheckoutSettings } from '../../checkout/validators/checkout.validators';
import { StoresService } from '../services/stores.service';

@Controller('stores/:storeId/settings')
@UseGuards(AuthGuard, StoreAccessGuard)
export class StoreSettingsController {
  constructor(private readonly stores: StoresService) {}

  @Get('checkout')
  @RequirePermission('settings:read')
  get(@Param('storeId') storeId: string) {
    return this.stores.getCheckoutSettings(storeId);
  }

  @Patch('checkout')
  @RequirePermission('settings:write')
  update(@Param('storeId') storeId: string, @Body() body: unknown) {
    const v = validateCheckoutSettings(body);
    if (!v.ok) throw new BadRequestException({ message: 'Invalid input', errors: v.errors });
    return this.stores.updateCheckoutSettings(storeId, v.value);
  }
}
