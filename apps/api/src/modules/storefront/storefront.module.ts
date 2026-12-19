import { Module } from '@nestjs/common';
import { StorefrontController } from './controllers/storefront.controller';
import { StorefrontService } from './services/storefront.service';

@Module({ controllers: [StorefrontController], providers: [StorefrontService] })
export class StorefrontModule {}
