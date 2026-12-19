import { Module } from '@nestjs/common';
import { PlatformSettingsController } from './platform-settings.controller';

@Module({ controllers: [PlatformSettingsController] })
export class PlatformSettingsModule {}
