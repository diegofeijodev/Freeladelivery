export const CEP_LOOKUP = Symbol('CEP_LOOKUP');

export interface CepAddress {
  cep: string;
  /** CEP de cidade pequena vale para a cidade inteira: vem sem rua e sem bairro. */
  street: string | null;
  district: string | null;
  /** Código do município no IBGE, a nossa chave de cidade. */
  cityId: number;
}

export interface CepLookup {
  /** null = o CEP não existe. Falha com `CepUnavailable` quando nenhum serviço respondeu. */
  find(cep: string): Promise<CepAddress | null>;
}

export class CepUnavailable extends Error {
  constructor() {
    super('Nenhum serviço de CEP respondeu.');
    this.name = 'CepUnavailable';
  }
}
