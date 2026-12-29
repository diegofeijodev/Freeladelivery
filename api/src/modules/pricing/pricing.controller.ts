import { Controller, Get, Header, Post } from '@nestjs/common';
import { CurrentUser, Public, SignedInUser, StaffOnly } from '../../common/auth/auth.decorators';
import { PerMinute } from '../../common/http/limits';
import { ZodBody } from '../../common/http/zod';
import { PricingBody, PricingService, pricingBody } from './pricing.service';

@Controller('v1')
export class PricingController {
  constructor(private readonly pricing: PricingService) {}

  // Quem pede é o servidor do site, a cada visita: todas as pessoas chegam aqui com o mesmo IP.
  @Public()
  @PerMinute(1200)
  @Header('Cache-Control', 'public, max-age=300')
  @Get('pricing')
  current() {
    return this.pricing.current();
  }

  @StaffOnly()
  @Get('staff/pricing')
  history() {
    return this.pricing.history();
  }

  @StaffOnly()
  @Post('staff/pricing')
  publish(@CurrentUser() user: SignedInUser, @ZodBody(pricingBody) body: PricingBody) {
    return this.pricing.publish(user.id, body);
  }
}
