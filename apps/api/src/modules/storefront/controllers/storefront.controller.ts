import { Controller, Get, Param } from '@nestjs/common';
import { StorefrontService } from '../services/storefront.service';

@Controller('storefront')
export class StorefrontController {
  constructor(private readonly storefront: StorefrontService) {}

  @Get(':tenant/pages/:handle')
  getPage(@Param('tenant') tenant: string, @Param('handle') handle: string) {
    return this.storefront.getPublishedPage(tenant, handle);
  }

  @Get(':tenant/products/:handle')
  getProduct(@Param('tenant') tenant: string, @Param('handle') handle: string) {
    return this.storefront.getProduct(tenant, handle);
  }
}
