import { Inject, Injectable, Logger } from '@nestjs/common';
import type { User } from '@prisma/client';
import { z } from 'zod';
import { hashPassword } from '../../common/auth/password';
import { OpenedSession, SessionService } from '../../common/auth/session.service';
import { PrismaService } from '../../common/database/prisma.service';
import { AppError } from '../../common/errors/app-error';
import { uniqueViolation } from '../../common/errors/unique';
import * as fields from '../../common/http/fields';
import { body, cityId, email, flag, fullName, mobile, newPassword, text } from '../../common/http/fields';
import { LEGAL_VERSIONS } from '../../domain/legal';
import { MAILER, Mailer } from '../../ports/mailer';
import { AccountsService, accountLocked } from '../accounts/accounts.service';
import { AuditService } from '../audit/audit.service';
import { PlacesService } from '../places/places.service';
import { DocumentsService } from '../registration/documents.service';
import { RegistrationService } from '../registration/registration.service';

const TERMS_MISSING = 'Para criar a conta, marque que você aceita os termos e a política de privacidade.';
const LOGIN_EMPTY = 'Digite seu WhatsApp ou e-mail e a senha.';

export const signupBody = body({
  name: fullName,
  cpf: fields.cpf,
  whatsapp: mobile,
  // Obrigatório, mas quem cobra é `signup`: a página antiga não manda o CEP e precisa ler antes que os termos mudaram.
  cep: fields.cep.optional(),
  // Só quando a busca do CEP não respondeu: aí a pessoa escolhe a cidade na lista.
  city_id: cityId.nullish(),
  email,
  password: newPassword,
  accepted_terms_version: text(TERMS_MISSING).min(1, TERMS_MISSING),
  accepted_privacy_version: text(TERMS_MISSING).min(1, TERMS_MISSING),
  whatsapp_opt_in: flag,
  // Vem do link da campanha, a pessoa nem vê: o que passar de 120 letras é cortado em vez de barrar o cadastro.
  source: z
    .string()
    .nullish()
    .transform((value) => value?.trim().slice(0, 120) || null),
});
export type SignupBody = z.infer<typeof signupBody>;

export const loginBody = body({
  identifier: text(LOGIN_EMPTY).trim().min(1, LOGIN_EMPTY).max(200, LOGIN_EMPTY),
  password: text(LOGIN_EMPTY).min(1, LOGIN_EMPTY).max(200, LOGIN_EMPTY),
});
export type LoginBody = z.infer<typeof loginBody>;

const FORGOT_EMPTY = 'Digite seu WhatsApp ou e-mail.';
export const forgotBody = body({ identifier: text(FORGOT_EMPTY).trim().min(1, FORGOT_EMPTY).max(200, FORGOT_EMPTY) });
export const resetBody = body({ token: text('Este link não vale mais. Peça um novo.'), password: newPassword });
export type ResetBody = z.infer<typeof resetBody>;
export const deleteBody = body({
  password: text('Digite sua senha atual.').min(1, 'Digite sua senha atual.').max(200, 'Senha não confere. Tente de novo.'),
});

const LINK_HOURS_BY_EMAIL = 1;

export interface SignedIn {
  session: OpenedSession;
  body: Awaited<ReturnType<AuthService['me']>>;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger('Conta');

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly accounts: AccountsService,
    private readonly registrations: RegistrationService,
    private readonly documents: DocumentsService,
    private readonly audit: AuditService,
    private readonly places: PlacesService,
    @Inject(MAILER) private readonly mailer: Mailer,
  ) {}

  async me(userId: string) {
    const user = await this.accounts.findById(userId);
    if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Entre na sua conta para continuar.');
    const { id, name, email: address, whatsapp, isStaff } = user;
    const registration = isStaff ? null : await this.registrations.stateOf(id);
    return { user: { id, name, email: address, whatsapp, is_staff: isStaff, registration } };
  }

  /** Cria conta, cadastro, aceites e sessão de uma vez. `created` é falso quando era só o mesmo pedido repetido. */
  async signup(input: SignupBody, ip: string): Promise<SignedIn & { created: boolean }> {
    if (input.accepted_terms_version !== LEGAL_VERSIONS.terms || input.accepted_privacy_version !== LEGAL_VERSIONS.privacy) {
      throw new AppError(409, 'LEGAL_VERSION_OUTDATED', 'Os termos mudaram. Atualize a página e confira de novo.');
    }
    const { cep } = input;
    if (!cep) throw new AppError(422, 'VALIDATION_ERROR', 'Confira os campos marcados.', { cep: fields.CEP_INVALID });
    // Antes da busca do CEP: quem já tem conta não pode depender de um serviço de fora para entrar.
    if (await this.accounts.exists(input)) return this.existingAccount(input);
    if (input.city_id) await this.places.requireCity(input.city_id);
    const cityId = input.city_id ?? (await this.places.cityOfCep(cep));
    const identity = { name: input.name, email: input.email, whatsapp: input.whatsapp };
    const passwordHash = await hashPassword(input.password);
    try {
      const { userId, session } = await this.prisma.$transaction(async (tx) => {
        const user = await this.accounts.create(tx, identity, passwordHash);
        const { cpf, whatsapp_opt_in: whatsappOptIn, source } = input;
        await this.registrations.createFor(tx, user.id, { cityId, cpf, cep, whatsappOptIn, source });
        await this.accounts.addConsent(tx, user.id, 'terms', true, ip);
        await this.accounts.addConsent(tx, user.id, 'privacy', true, ip);
        await this.accounts.addConsent(tx, user.id, 'whatsapp', whatsappOptIn, ip);
        return { userId: user.id, session: await this.sessions.open(tx, user.id) };
      });
      return { created: true, session, body: await this.me(userId) };
    } catch (error) {
      // Dois pedidos ao mesmo tempo passam pela conferência lá de cima. Quem decide é o índice único do banco.
      if (!uniqueViolation(error)) throw error;
      return this.existingAccount(input);
    }
  }

  private async existingAccount(input: SignupBody): Promise<SignedIn & { created: boolean }> {
    const repeated = await this.repeatedSignup(input);
    if (repeated) return { created: false, ...repeated };
    throw await this.accounts.takenError({ email: input.email, whatsapp: input.whatsapp });
  }

  /** Tocou no botão, perdeu o sinal e tocou de novo: com os mesmos dados e a senha certa, entra em vez de dar erro. */
  private async repeatedSignup({ email: address, whatsapp, password }: SignupBody): Promise<SignedIn | null> {
    const user = await this.accounts.findByIdentifier(address);
    if (!user || user.isStaff || user.whatsapp !== whatsapp) return null;
    if ((await this.accounts.checkPassword(user, password)) !== 'ok') return null;
    return this.signIn(user);
  }

  async login({ identifier, password }: LoginBody): Promise<SignedIn> {
    const user = await this.accounts.findByIdentifier(identifier);
    const check = await this.accounts.checkPassword(user, password);
    if (check === 'locked') throw accountLocked();
    if (check === 'wrong' || !user) {
      const message = 'WhatsApp, e-mail ou senha não conferem. Tente de novo. Depois de 5 erros, a entrada trava por 15 minutos.';
      throw new AppError(401, 'INVALID_CREDENTIALS', message);
    }
    return this.signIn(user);
  }

  private async signIn({ id }: Pick<User, 'id'>): Promise<SignedIn> {
    return { session: await this.sessions.open(this.prisma, id), body: await this.me(id) };
  }

  /** A resposta depende só da configuração do servidor, nunca de a conta existir. */
  forgotPassword(identifier: string): { channel: 'email' | 'support' } {
    if (!this.mailer.canDeliver) return { channel: 'support' };
    // Sem esperar: o tempo da resposta também não pode contar se existe conta.
    void this.mailResetLink(identifier).catch((error: unknown) => {
      this.logger.error(`Link de nova senha não saiu: ${error instanceof Error ? error.name : 'erro'}`);
    });
    return { channel: 'email' };
  }

  private async mailResetLink(identifier: string): Promise<void> {
    const user = await this.accounts.findByIdentifier(identifier);
    if (!user || this.accounts.askedForLinkRecently(user)) return;
    const { url } = await this.accounts.createResetLink(user.id, LINK_HOURS_BY_EMAIL);
    await this.mailer.sendPasswordReset(user.email, url);
  }

  async resetPassword({ token, password }: ResetBody): Promise<SignedIn> {
    const opened = await this.prisma.$transaction(async (tx) => {
      const userId = await this.accounts.resetPassword(tx, token, password);
      return userId && { userId, session: await this.sessions.open(tx, userId) };
    });
    if (!opened) throw new AppError(410, 'RESET_LINK_INVALID', 'Este link não vale mais. Peça um novo.');
    return { session: opened.session, body: await this.me(opened.userId) };
  }

  /** Apaga a conta e tudo que é dela em uma transação, e depois os arquivos. Fica o histórico do que foi feito, sem dado pessoal. */
  async deleteAccount(userId: string, password: string): Promise<void> {
    await this.accounts.confirmPassword(userId, password);
    const keys = await this.prisma.$transaction(async (tx) => {
      // Travar o cadastro impede um envio de documento no meio, que deixaria um arquivo sem dono.
      await this.registrations.lock(tx, userId);
      const files = await this.documents.keysOf(tx, userId);
      await this.audit.forget(tx, userId);
      await this.accounts.delete(tx, userId);
      return files;
    });
    await this.documents.removeFiles(keys);
  }
}
