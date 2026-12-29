import { Controller, Get, HttpCode, Patch, Post, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { CurrentUser, Public, SignedInUser, StaffOnly } from '../../common/auth/auth.decorators';
import { sendCsv } from '../../common/http/file-response';
import { PerMinute } from '../../common/http/limits';
import { UuidParam } from '../../common/http/params';
import { ZodBody, ZodQuery } from '../../common/http/zod';
import { todaySp } from '../../domain/dates';
import {
  InterestBody,
  InterestFilters,
  InterestPatch,
  InterestQuery,
  RestaurantsService,
  interestBody,
  interestExportQuery,
  interestPatch,
  interestQuery,
} from './restaurants.service';

@Controller('v1')
export class RestaurantsController {
  constructor(private readonly restaurants: RestaurantsService) {}

  @Public()
  @PerMinute(5)
  @HttpCode(204)
  @Post('restaurant-interests')
  add(@ZodBody(interestBody) body: InterestBody): Promise<void> {
    return this.restaurants.add(body);
  }

  @StaffOnly()
  @Get('staff/restaurant-interests')
  list(@ZodQuery(interestQuery) query: InterestQuery) {
    return this.restaurants.list(query);
  }

  @StaffOnly()
  @PerMinute(5)
  @Get('staff/restaurant-interests/export')
  async export(@CurrentUser() user: SignedInUser, @ZodQuery(interestExportQuery) query: InterestFilters, @Res() reply: FastifyReply) {
    return sendCsv(reply, `restaurantes-${todaySp()}.csv`, await this.restaurants.export(user.id, query));
  }

  @StaffOnly()
  @Patch('staff/restaurant-interests/:id')
  update(@CurrentUser() user: SignedInUser, @UuidParam() id: string, @ZodBody(interestPatch) body: InterestPatch) {
    return this.restaurants.update(user.id, id, body);
  }
}
