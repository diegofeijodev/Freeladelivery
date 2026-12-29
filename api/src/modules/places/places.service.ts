import { Inject, Injectable } from '@nestjs/common';
import type { City } from '@prisma/client';
import { PrismaService } from '../../common/database/prisma.service';
import { AppError } from '../../common/errors/app-error';
import { searchable } from '../../domain/text';
import { CEP_LOOKUP, CepLookup, CepUnavailable } from '../../ports/cep-lookup';

export interface CityWire {
  id: number;
  name: string;
  state: string;
}

export const cityWire = ({ id, name, state }: Pick<City, 'id' | 'name' | 'state'>): CityWire => ({ id, name, state });

const CEP_NOT_FOUND = 'Não achamos este CEP. Confira os números.';

@Injectable()
export class PlacesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CEP_LOOKUP) private readonly cepLookup: CepLookup,
  ) {}

  /** Nome igual, depois nome que começa, depois nome que contém. Aceita também "santa luzia mg". */
  async searchCities(query: string, limit: number): Promise<CityWire[]> {
    const text = searchable(query);
    if (!text) return [];
    return this.prisma.$queryRaw<CityWire[]>`
      SELECT id, name, state FROM cities
      WHERE search_name LIKE ${`%${text}%`} OR search_name || ' ' || lower(state) LIKE ${`${text}%`}
      ORDER BY search_name = ${text} DESC, search_name LIKE ${`${text}%`} DESC, search_name, state
      LIMIT ${limit}`;
  }

  /** Cidade inventada vira erro no campo, e não erro de chave estrangeira. */
  async requireCity(id: number, field = 'city_id'): Promise<void> {
    if ((await this.prisma.city.count({ where: { id } })) === 0) {
      throw new AppError(422, 'VALIDATION_ERROR', 'Confira os campos marcados.', { [field]: 'Escolha a cidade na lista.' });
    }
  }

  /** A cidade de um CEP, para criar a conta. Quando a busca não responde, a pessoa escolhe a cidade e o cadastro não para. */
  async cityOfCep(cep: string): Promise<number> {
    const found = await this.cepLookup.find(cep).catch((error: unknown) => {
      if (error instanceof CepUnavailable) return { cityId: null };
      throw error;
    });
    const refuse = (field: string, message: string) =>
      new AppError(422, 'VALIDATION_ERROR', 'Confira os campos marcados.', { [field]: message });
    if (!found) throw refuse('cep', CEP_NOT_FOUND);
    const city = found.cityId && (await this.prisma.city.findUnique({ where: { id: found.cityId } }));
    if (!city) throw refuse('city_id', 'Não descobrimos a cidade por este CEP. Escolha na lista.');
    return city.id;
  }

  async findCep(cep: string) {
    try {
      const found = await this.cepLookup.find(cep);
      if (!found) throw new AppError(404, 'CEP_NOT_FOUND', CEP_NOT_FOUND);
      const city = await this.prisma.city.findUnique({ where: { id: found.cityId } });
      return { cep, street: found.street, district: found.district, city: city && cityWire(city) };
    } catch (error) {
      if (error instanceof CepUnavailable) {
        throw new AppError(503, 'CEP_UNAVAILABLE', 'A busca do CEP não respondeu. Escreva o endereço.');
      }
      throw error;
    }
  }
}
