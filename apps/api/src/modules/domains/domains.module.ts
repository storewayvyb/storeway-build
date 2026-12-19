import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { DomainsController } from './controllers/domains.controller';
import { InternalController } from './controllers/internal.controller';
import { DomainsService } from './services/domains.service';

@Module({
  imports: [ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 60 }])],
  controllers: [DomainsController, InternalController],
  providers: [DomainsService],
  exports: [DomainsService],
})
export class DomainsModule {}
