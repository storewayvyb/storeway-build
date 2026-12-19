import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../access-control/guards/auth.guard';
import { StoreAccessGuard } from '../../access-control/guards/store-access.guard';
import { RequirePermission } from '../../access-control/decorators/require-permission.decorator';
import { ProductsService } from '../services/products.service';
import { validateProductCreate, validateProductPatch, validateVariantPatch } from '../validators/product.validators';
import type { Checked } from '../validators/product.validators';

function ok<T>(r: Checked<T>): T {
  if (!r.ok) throw new BadRequestException({ message: 'Invalid input', errors: r.errors });
  return r.value;
}

@Controller('stores/:storeId/products')
@UseGuards(AuthGuard, StoreAccessGuard)
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @RequirePermission('products:read')
  list(@Param('storeId') storeId: string, @Query() query: { page?: string; limit?: string; q?: string; status?: string }) {
    return this.products.list(storeId, query);
  }

  @Post()
  @RequirePermission('products:write')
  create(@Param('storeId') storeId: string, @Body() body: unknown) {
    return this.products.create(storeId, ok(validateProductCreate(body)));
  }

  @Get(':productId')
  @RequirePermission('products:read')
  get(@Param('storeId') storeId: string, @Param('productId') productId: string) {
    return this.products.get(storeId, productId);
  }

  @Patch(':productId')
  @RequirePermission('products:write')
  update(@Param('storeId') storeId: string, @Param('productId') productId: string, @Body() body: unknown) {
    return this.products.update(storeId, productId, ok(validateProductPatch(body)));
  }

  @Delete(':productId')
  @RequirePermission('products:write')
  archive(@Param('storeId') storeId: string, @Param('productId') productId: string) {
    return this.products.archive(storeId, productId);
  }

  @Post(':productId/variants')
  @RequirePermission('products:write')
  addVariant(@Param('storeId') storeId: string, @Param('productId') productId: string, @Body() body: unknown) {
    return this.products.addVariant(storeId, productId, body);
  }

  @Patch(':productId/variants/:variantId')
  @RequirePermission('products:write')
  updateVariant(
    @Param('storeId') storeId: string,
    @Param('productId') productId: string,
    @Param('variantId') variantId: string,
    @Body() body: unknown,
  ) {
    return this.products.updateVariant(storeId, productId, variantId, ok(validateVariantPatch(body)));
  }

  @Delete(':productId/variants/:variantId')
  @RequirePermission('products:write')
  removeVariant(@Param('storeId') storeId: string, @Param('productId') productId: string, @Param('variantId') variantId: string) {
    return this.products.removeVariant(storeId, productId, variantId);
  }
}
