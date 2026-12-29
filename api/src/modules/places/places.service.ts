import { Injectable } from '@nestjs/common';
import type { City } from '@prisma/client';
import { PrismaService } from '../../common/database/prisma.service';
import { AppError } from '../../common/errors/app-error';
import { searchable } from '../../domain/text';

export interface CityWire {
  id: number;
  name: string;
  state: string;
}

export const cityWire = ({ id, name, state }: Pick<City, 'id' | 'name' | 'state'>): CityWire => ({ id, name, state });

@Injectable()
export class PlacesService {
  constructor(private readonly prisma: PrismaService) {}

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
  async requireCity(id: number): Promise<void> {
    if ((await this.prisma.city.count({ where: { id } })) === 0) {
      throw new AppError(422, 'VALIDATION_ERROR', 'Confira os campos marcados.', { city_id: 'Escolha a cidade na lista.' });
    }
  }
}
