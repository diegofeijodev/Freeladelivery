import { PrismaClient } from '@prisma/client';
import { loadEnv, readEnvFile } from '../common/config/env';

/** Prepara o ambiente e o banco para um comando, e fecha tudo no fim. Erro vira código de saída 1. */
export function run(command: (prisma: PrismaClient, args: string[]) => Promise<void>): void {
  readEnvFile();
  loadEnv();
  const prisma = new PrismaClient();
  command(prisma, process.argv.slice(2))
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}

/** `--email x` devolve "x". */
export function option(args: string[], name: string): string | undefined {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? undefined : args[at + 1];
}
