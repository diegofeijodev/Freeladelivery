import { Controller, Get, Header, Param } from '@nestjs/common';
import { z } from 'zod';
import { Public } from '../../common/auth/auth.decorators';
import { AppError } from '../../common/errors/app-error';
import { body, line } from '../../common/http/fields';
import { PerMinute } from '../../common/http/limits';
import { ZodQuery } from '../../common/http/zod';
import { onlyDigits } from '../../domain/cpf';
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

  /** Só com login, para dificultar o gasto da nossa cota: o ViaCEP bloqueia quem usa em massa. */
  @PerMinute(30)
  @Get('cep/:cep')
  cep(@Param('cep') value: string) {
    const cep = onlyDigits(value);
    if (cep.length !== 8)
      throw new AppError(422, 'VALIDATION_ERROR', 'Confira os campos marcados.', { cep: 'Digite o CEP com 8 números.' });
    return this.places.findCep(cep);
  }
}
