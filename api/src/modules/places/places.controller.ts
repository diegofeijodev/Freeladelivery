import { Controller, Get, Header } from '@nestjs/common';
import { z } from 'zod';
import { Public } from '../../common/auth/auth.decorators';
import { body, line } from '../../common/http/fields';
import { ZodQuery } from '../../common/http/zod';
import { PlacesService } from './places.service';

const citiesQuery = body({
  q: line(2, 60, 'Digite pelo menos 2 letras.'),
  limit: z.coerce
    .number({ invalid_type_error: 'Use de 1 a 20.' })
    .int('Use de 1 a 20.')
    .min(1, 'Use de 1 a 20.')
    .max(20, 'Use de 1 a 20.')
    .default(10),
});

@Controller('v1')
export class PlacesController {
  constructor(private readonly places: PlacesService) {}

  @Public()
  @Header('Cache-Control', 'public, max-age=86400')
  @Get('cities')
  async cities(@ZodQuery(citiesQuery) { q, limit }: z.infer<typeof citiesQuery>) {
    return { cities: await this.places.searchCities(q, limit) };
  }
}
