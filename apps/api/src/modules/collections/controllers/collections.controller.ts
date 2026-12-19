import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../access-control/guards/auth.guard';
import { StoreAccessGuard } from '../../access-control/guards/store-access.guard';
import { RequirePermission } from '../../access-control/decorators/require-permission.decorator';
import { CollectionsService } from '../services/collections.service';
import { validateCollection, validateProductIds } from '../validators/collection.validators';
import type { Checked } from '../validators/collection.validators';

function ok<T>(r: Checked<T>): T {
  if (!r.ok) throw new BadRequestException({ message: 'Invalid input', errors: r.errors });
  return r.value;
}

@Controller('stores/:storeId/collections')
@UseGuards(AuthGuard, StoreAccessGuard)
export class CollectionsController {
  constructor(private readonly collections: CollectionsService) {}

  @Get()
  @RequirePermission('products:read')
  list(@Param('storeId') storeId: string) {
    return this.collections.list(storeId);
  }

  @Post()
  @RequirePermission('products:write')
  create(@Param('storeId') storeId: string, @Body() body: unknown) {
    return this.collections.create(storeId, ok(validateCollection(body)));
  }

  @Get(':collectionId')
  @RequirePermission('products:read')
  get(@Param('storeId') storeId: string, @Param('collectionId') id: string) {
    return this.collections.get(storeId, id);
  }

  @Patch(':collectionId')
  @RequirePermission('products:write')
  update(@Param('storeId') storeId: string, @Param('collectionId') id: string, @Body() body: unknown) {
    return this.collections.update(storeId, id, ok(validateCollection(body, true)));
  }

  @Delete(':collectionId')
  @RequirePermission('products:write')
  remove(@Param('storeId') storeId: string, @Param('collectionId') id: string) {
    return this.collections.remove(storeId, id);
  }

  @Put(':collectionId/products')
  @RequirePermission('products:write')
  setProducts(@Param('storeId') storeId: string, @Param('collectionId') id: string, @Body() body: { productIds?: unknown }) {
    return this.collections.setProducts(storeId, id, ok(validateProductIds(body?.productIds)));
  }
}
