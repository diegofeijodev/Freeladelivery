import { describe, expect, it } from 'vitest';
import { eventText } from './history';
import { passwordMessage, statusMessage } from './messages';
import type { RegistrationFile } from './wire';

const base = {
  account: {
    name: 'Ana Souza',
    whatsapp: '5511987654321',
    email: 'ana@example.com',
    whatsapp_opt_in: true,
    city: { id: 3550308, name: 'São Paulo', uf: 'SP' },
  },
  status: 'draft',
  next_step: 'documents',
  documents: [],
  decision_message: null,
} as unknown as RegistrationFile;
const file = (patch: Partial<RegistrationFile>) => ({ ...base, ...patch }) as RegistrationFile;

describe('mensagem da equipe pelo WhatsApp', () => {
  it('diz onde a pessoa parou', () => {
    expect(statusMessage(base)).toContain('parou em "Documentos"');
    expect(statusMessage(file({ next_step: 'functions' }))).toContain('Você criou sua conta e falta completar o cadastro.');
  });

  it('lista o documento e o motivo do pedido de correção', () => {
    const message = statusMessage(
      file({
        status: 'changes_requested',
        decision_message: 'O CPF não bate.',
        documents: [{ kind: 'crlv', status: 'rejected', reject_reason: 'cropped', note: null }] as unknown as RegistrationFile['documents'],
      }),
    );
    expect(message).toContain('- Documento da moto (CRLV): uma parte ficou de fora');
    expect(message).toContain('O CPF não bate.');
  });

  it('não promete aviso a quem não quer receber', () => {
    expect(statusMessage(file({ status: 'approved' }))).toContain('chamamos você por aqui');
    expect(statusMessage(file({ status: 'approved', account: { ...base.account, whatsapp_opt_in: false } }))).not.toContain(
      'chamamos você por aqui',
    );
  });

  it('leva o motivo da recusa', () => {
    expect(statusMessage(file({ status: 'rejected', decision_message: 'Já existe outro cadastro com os seus dados.' }))).toContain(
      'Motivo: Já existe outro cadastro',
    );
  });

  it('manda o link de senha com o prazo no horário de Brasília', () => {
    const message = passwordMessage('Ana Souza', 'https://exemplo.test/nova-senha#x', '2026-12-30T15:05:00.000Z');
    expect(message).toContain('https://exemplo.test/nova-senha#x');
    expect(message).toContain('30/12 às 12h05');
  });
});

describe('histórico em frase', () => {
  const event = (action: string, data: Record<string, unknown> = {}, actor_name: string | null = 'Bia') =>
    ({ id: '1', action, actor_name, data, created_at: '2026-12-29T04:00:00.000Z' }) as unknown as RegistrationFile['events'][number];

  it('diz o que a equipe confirmou', () => {
    expect(
      eventText(
        event('registration_approved', { confirmed_requirements: ['requirement.ear', 'requirement.course'], note: null }),
        'Ana Souza',
      ),
    ).toBe('Bia aprovou o cadastro. Confirmou EAR e curso');
  });

  it('diz o que a pessoa mudou depois de aprovada', () => {
    expect(eventText(event('registration_returned', { changed: ['license'] }, null), 'Ana Souza')).toContain('Ana mudou "CNH e moto"');
  });

  it('mostra o código quando a ação é nova, em vez de esconder', () => {
    expect(eventText(event('algo_novo'), 'Ana Souza')).toContain('algo_novo');
  });
});
