import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../access-control/guards/auth.guard';
import type { HttpRequest } from '../../../common/auth/http';
import { StoresService } from '../services/stores.service';

@Controller('stores')
@UseGuards(AuthGuard)
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  @Post()
  create(@Req() req: HttpRequest, @Body() body: { name?: unknown; subdomain?: unknown }) {
    return this.stores.create(req.user!.id, body);
  }

  @Get()
  mine(@Req() req: HttpRequest) {
    return this.stores.listMine(req.user!.id);
  }
}
