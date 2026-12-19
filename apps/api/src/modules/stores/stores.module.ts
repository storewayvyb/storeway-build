import { Module } from '@nestjs/common';
import { StoreSettingsController } from './controllers/store-settings.controller';
import { StoresController } from './controllers/stores.controller';
import { StoresService } from './services/stores.service';

@Module({ controllers: [StoresController, StoreSettingsController], providers: [StoresService], exports: [StoresService] })
export class StoresModule {}
