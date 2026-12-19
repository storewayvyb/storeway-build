import { Module } from '@nestjs/common';
import { PagesController } from './controllers/pages.controller';
import { PagesService } from './services/pages.service';

@Module({ controllers: [PagesController], providers: [PagesService] })
export class PagesModule {}
