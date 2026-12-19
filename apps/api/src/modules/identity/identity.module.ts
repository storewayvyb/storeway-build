import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './controllers/auth.controller';
import { EmailVerificationService } from './services/email-verification.service';
import { IdentityService } from './services/identity.service';

@Module({
  imports: [ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 60 }])],
  controllers: [AuthController],
  providers: [IdentityService, EmailVerificationService],
  exports: [IdentityService, EmailVerificationService],
})
export class IdentityModule {}
