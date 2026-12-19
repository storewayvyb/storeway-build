import { Body, Controller, Get, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../access-control/guards/auth.guard';
import { StoreAccessGuard } from '../../access-control/guards/store-access.guard';
import { RequirePermission } from '../../access-control/decorators/require-permission.decorator';
import type { HttpRequest } from '../../../common/auth/http';
import { PagesService } from '../services/pages.service';

// Every route: signed in, member of :storeId, and the role must hold the permission below.
@Controller('stores/:storeId/pages')
@UseGuards(AuthGuard, StoreAccessGuard)
export class PagesController {
  constructor(private readonly pages: PagesService) {}

  @Get()
  @RequirePermission('pages:read')
  list(@Param('storeId') storeId: string) {
    return this.pages.list(storeId);
  }

  @Post()
  @RequirePermission('pages:write')
  create(@Param('storeId') storeId: string, @Body() body: { title?: unknown; handle?: unknown; type?: unknown }) {
    return this.pages.create(storeId, body);
  }

  @Get(':pageId')
  @RequirePermission('pages:read')
  get(@Param('storeId') storeId: string, @Param('pageId') pageId: string) {
    return this.pages.get(storeId, pageId);
  }

  @Put(':pageId/draft')
  @RequirePermission('pages:write')
  saveDraft(
    @Param('storeId') storeId: string,
    @Param('pageId') pageId: string,
    @Body() body: { document?: unknown; baseUpdatedAt?: unknown },
  ) {
    return this.pages.saveDraft(storeId, pageId, body);
  }

  @Post(':pageId/publish')
  @RequirePermission('pages:publish')
  publish(@Param('storeId') storeId: string, @Param('pageId') pageId: string, @Req() req: HttpRequest) {
    return this.pages.publish(storeId, pageId, req.user!.id);
  }
}
