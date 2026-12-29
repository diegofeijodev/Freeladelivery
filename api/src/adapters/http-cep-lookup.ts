import { Logger } from '@nestjs/common';
import { z } from 'zod';
import { CepAddress, CepLookup, CepUnavailable } from '../ports/cep-lookup';

const TIMEOUT_MS = 4000;

const found = z.object({ logradouro: z.string().optional(), bairro: z.string().optional(), ibge: z.string().regex(/^\d{7}$/) });
const missing = z.object({ erro: z.union([z.literal('true'), z.literal(true)]) });

/**
 * ViaCEP primeiro. O OpenCEP entra só quando o ViaCEP falha: ele devolve endereço até para CEP que não existe
 * (99999-999 vira Sarandi, PR), então não serve para desmentir um "não encontrado". E quando ele não acha, o CEP pode
 * existir: só o ViaCEP diz que um CEP não existe.
 */
export class HttpCepLookup implements CepLookup {
  private readonly logger = new Logger('CEP');

  constructor(private readonly request: typeof fetch = fetch) {}

  async find(cep: string): Promise<CepAddress | null> {
    const [main, backup] = [`https://viacep.com.br/ws/${cep}/json/`, `https://opencep.com/v1/${cep}`];
    for (const url of [main, backup]) {
      try {
        const address = await this.ask(url, cep);
        if (address || url === main) return address;
      } catch (error) {
        this.logger.warn(`${new URL(url).host} falhou: ${error instanceof Error ? error.name : 'erro'}`);
      }
    }
    throw new CepUnavailable();
  }

  private async ask(url: string, cep: string): Promise<CepAddress | null> {
    const response = await this.request(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body: unknown = await response.json();
    if (missing.safeParse(body).success) return null;
    const { logradouro, bairro, ibge } = found.parse(body);
    return { cep, street: logradouro?.trim() || null, district: bairro?.trim() || null, cityId: Number(ibge) };
  }
}
