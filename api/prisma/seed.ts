import { PrismaClient } from '@prisma/client';
import { searchable } from '../src/domain/text';
import municipios from './data/municipios.json';

const prisma = new PrismaClient();

/** Pode rodar quantas vezes quiser: cidade nova entra, nome corrigido atualiza, e valor já publicado não é tocado. */
async function main(): Promise<void> {
  const cities = (municipios as [number, string, string][]).map(([id, name, state]) => ({
    id,
    name,
    state,
    search_name: searchable(name),
  }));
  await prisma.$executeRaw`
    INSERT INTO cities (id, name, state, search_name)
    SELECT id, name, state, search_name
    FROM jsonb_to_recordset(${JSON.stringify(cities)}::jsonb) AS c(id int, name text, state char(2), search_name text)
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, state = EXCLUDED.state, search_name = EXCLUDED.search_name`;

  await prisma.pricingVersion.upsert({
    where: { version: 1 },
    update: {},
    create: {
      version: 1,
      shiftHours: 6,
      arrivalCents: 8000,
      bands: [
        { max_km: 4, cents: 500 },
        { max_km: 7, cents: 700 },
        { max_km: 10, cents: 900 },
      ],
      appFeeCents: 990,
      pixFeeCents: 185,
      insuranceFeeCents: 300,
      reason: 'Valores do protótipo.',
    },
  });
  console.log(`Cidades: ${await prisma.city.count()}. Versões de valores: ${await prisma.pricingVersion.count()}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
