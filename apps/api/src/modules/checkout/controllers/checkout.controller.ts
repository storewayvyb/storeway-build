import { BadRequestException, Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { CheckoutService } from '../services/checkout.service';
import { validateCheckout } from '../validators/checkout.validators';

@Controller('storefront/:tenant/checkout')
@UseGuards(ThrottlerGuard)
export class CheckoutController {
  constructor(private readonly checkout: CheckoutService) {}

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  place(@Param('tenant') tenant: string, @Body() body: unknown) {
    const v = validateCheckout(body);
    if (!v.ok) throw new BadRequestException({ message: 'Invalid input', errors: v.errors });
    return this.checkout.place(tenant, v.value);
  }
}
