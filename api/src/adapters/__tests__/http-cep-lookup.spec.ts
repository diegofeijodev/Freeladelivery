import { Logger } from '@nestjs/common';
import { CepUnavailable } from '../../ports/cep-lookup';
import { HttpCepLookup } from '../http-cep-lookup';

const SE = { logradouro: 'Praça da Sé', bairro: 'Sé', ibge: '3550308' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** Responde a cada serviço na ordem em que ele é chamado e guarda quem foi chamado. */
function lookupWith(...answers: (Response | Error)[]) {
  const hosts: string[] = [];
  const request = (async (url: string) => {
    hosts.push(new URL(url).host);
    const answer = answers.shift();
    if (!answer || answer instanceof Error) throw answer ?? new Error('chamada a mais');
    return answer;
  }) as unknown as typeof fetch;
  return { lookup: new HttpCepLookup(request), hosts };
}

describe('busca de CEP', () => {
  beforeAll(() => Logger.overrideLogger(false));
  afterAll(() => Logger.overrideLogger(['log', 'warn', 'error']));

  it('devolve rua, bairro e o código do município', async () => {
    const { lookup, hosts } = lookupWith(json(SE));
    expect(await lookup.find('01001000')).toEqual({ cep: '01001000', street: 'Praça da Sé', district: 'Sé', cityId: 3550308 });
    expect(hosts).toEqual(['viacep.com.br']);
  });
  it('CEP que não existe é null e não consulta a reserva', async () => {
    const { lookup, hosts } = lookupWith(json({ erro: 'true' }));
    expect(await lookup.find('99999999')).toBeNull();
    expect(hosts).toEqual(['viacep.com.br']);
  });
  it('usa a reserva quando o primeiro cai ou responde outra coisa', async () => {
    expect((await lookupWith(new Error('fora'), json(SE)).lookup.find('01001000'))?.cityId).toBe(3550308);
    expect((await lookupWith(json({}, 502), json(SE)).lookup.find('01001000'))?.cityId).toBe(3550308);
    expect((await lookupWith(json({ oi: 1 }), json(SE)).lookup.find('01001000'))?.cityId).toBe(3550308);
  });
  it('CEP único da cidade vem sem rua', async () => {
    const { lookup } = lookupWith(json({ logradouro: '', bairro: '', ibge: '3525904' }));
    expect(await lookup.find('13200000')).toMatchObject({ street: null, district: null });
  });
  it('a reserva não achar não prova que o CEP não existe', async () => {
    await expect(lookupWith(new Error('fora'), json({}, 404)).lookup.find('01001000')).rejects.toBeInstanceOf(CepUnavailable);
  });
  it('avisa quando os dois caem', async () => {
    await expect(lookupWith(new Error('a'), new Error('b')).lookup.find('01001000')).rejects.toBeInstanceOf(CepUnavailable);
  });
});
