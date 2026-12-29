import { Inject, Injectable } from '@nestjs/common';
import type { ConsentKind, Prisma, User } from '@prisma/client';
import { CLEARED, NO_RESET_LINK, afterFailure, isLocked } from '../../common/auth/login-lock';
import { hashPassword, verifyPassword } from '../../common/auth/password';
import { hashToken, newToken } from '../../common/auth/token';
import { ENV, Env } from '../../common/config/env';
import { PrismaService } from '../../common/database/prisma.service';
import { AppError, FieldErrors } from '../../common/errors/app-error';
import { LEGAL_VERSIONS } from '../../domain/legal';
import { normalizeMobile } from '../../domain/phone';
import { searchable } from '../../domain/text';

export type PasswordCheck = 'ok' | 'wrong' | 'locked';

export interface AccountIdentity {
  name: string;
  email: string;
  whatsapp: string;
}

const HOUR_MS = 60 * 60_000;
const MIN_MS = 60_000;

export const accountLocked = () =>
  new AppError(
    429,
    'ACCOUNT_LOCKED',
    'A entrada travou por 15 minutos porque a senha foi digitada errada 5 vezes. Espere ou peça uma senha nova, que destrava na hora.',
  );

/** Dono de `users` e `consents`: quem é a pessoa, a senha dela e o que ela aceitou. */
@Injectable()
export class AccountsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /** Com `@` é e-mail; senão, é celular. */
  async findByIdentifier(identifier: string): Promise<User | null> {
    const text = identifier.trim();
    if (text.includes('@')) return this.prisma.user.findUnique({ where: { email: text.toLowerCase() } });
    const whatsapp = normalizeMobile(text);
    return whatsapp ? this.prisma.user.findUnique({ where: { whatsapp } }) : null;
  }

  create(db: Prisma.TransactionClient, identity: AccountIdentity, passwordHash: string): Promise<User> {
    return db.user.create({ data: { ...identity, searchName: searchable(identity.name), passwordHash } });
  }

  /** Trocar o contato inutiliza o link de senha: ele foi mandado para o número ou o e-mail antigo, que pode ser de outra pessoa. */
  async update(
    db: Prisma.TransactionClient,
    id: string,
    current: Pick<User, 'email' | 'whatsapp'>,
    { name, email, whatsapp }: Partial<AccountIdentity>,
  ): Promise<void> {
    const moved = (email ?? current.email) !== current.email || (whatsapp ?? current.whatsapp) !== current.whatsapp;
    await db.user.update({
      where: { id },
      data: { name, email, whatsapp, ...(name && { searchName: searchable(name) }), ...(moved && NO_RESET_LINK) },
    });
  }

  async addConsent(db: Prisma.TransactionClient, userId: string, kind: ConsentKind, granted: boolean, ip: string): Promise<void> {
    await db.consent.create({ data: { userId, kind, granted, ip, version: LEGAL_VERSIONS[kind] } });
  }

  consentsOf(userId: string) {
    return this.prisma.consent.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
  }

  async exists({ email, whatsapp }: Pick<AccountIdentity, 'email' | 'whatsapp'>): Promise<boolean> {
    return (await this.prisma.user.count({ where: { OR: [{ email }, { whatsapp }] } })) > 0;
  }

  /** Diz qual dos dois já tem dono, para a tela marcar o campo certo. */
  async takenError({ email, whatsapp }: Partial<AccountIdentity>, exceptId?: string): Promise<AppError> {
    const taken = (where: Prisma.UserWhereInput) =>
      this.prisma.user.count({ where: { ...where, ...(exceptId && { id: { not: exceptId } }) } });
    const fields: FieldErrors = {};
    if (email && (await taken({ email }))) fields.email = 'Este e-mail já tem cadastro. Entre na sua conta ou crie uma senha nova.';
    if (whatsapp && (await taken({ whatsapp }))) fields.whatsapp = 'Este WhatsApp já tem cadastro. Entre na sua conta.';
    return new AppError(409, 'ACCOUNT_EXISTS', 'Você já tem cadastro. Entre na sua conta para continuar de onde parou.', fields);
  }

  /**
   * Confere a senha e conta o erro. A conta é travada na linha do banco depois da comparação: tentativas ao mesmo tempo não
   * passam do quinto erro, e com a trava ligada nem a senha certa responde diferente.
   */
  async checkPassword(user: User | null, password: string): Promise<PasswordCheck> {
    if (user && isLocked(user, new Date())) return 'locked';
    const matches = await verifyPassword(password, user?.passwordHash ?? null);
    if (!user) return 'wrong';
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      const current = await tx.user.findUnique({ where: { id: user.id } });
      // Senha trocada entre a leitura e agora: o que foi comparado não vale mais.
      if (!current || current.passwordHash !== user.passwordHash) return 'wrong';
      if (isLocked(current, new Date())) return 'locked';
      if (matches) {
        if (current.failedLogins > 0) await tx.user.update({ where: { id: user.id }, data: CLEARED });
        return 'ok';
      }
      const attempts = afterFailure(current, new Date());
      await tx.user.update({ where: { id: user.id }, data: attempts });
      return attempts.lockedUntil ? 'locked' : 'wrong';
    });
  }

  /** Para trocar dado que abre a conta e para excluir: pede a senha de quem já está logado. */
  async confirmPassword(userId: string, password: string): Promise<void> {
    const check = await this.checkPassword(await this.findById(userId), password);
    if (check === 'locked') throw accountLocked();
    if (check === 'wrong') {
      const message = 'Senha não confere. Tente de novo.';
      throw new AppError(422, 'WRONG_PASSWORD', message, { password: message });
    }
  }

  /** Só um link vale por conta: gerar outro inutiliza o anterior. O token vai depois do `#` para não cair em log de acesso. */
  async createResetLink(
    userId: string,
    hours: number,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<{ url: string; expiresAt: Date }> {
    const token = newToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + hours * HOUR_MS);
    await db.user.update({
      where: { id: userId },
      data: { resetTokenHash: hashToken(token), resetTokenExpiresAt: expiresAt, resetTokenCreatedAt: now },
    });
    return { url: `${this.env.WEB_URL.replace(/\/$/, '')}/nova-senha#token=${token}`, expiresAt };
  }

  askedForLinkRecently({ resetTokenCreatedAt }: User): boolean {
    return resetTokenCreatedAt !== null && Date.now() - resetTokenCreatedAt.getTime() < 2 * MIN_MS;
  }

  /** Troca a senha, tira a trava, inutiliza o link e encerra todas as sessões. Devolve de quem é, ou nulo se o link não vale. */
  async resetPassword(db: Prisma.TransactionClient, token: string, password: string): Promise<string | null> {
    const resetTokenHash = hashToken(token);
    const user = await db.user.findUnique({ where: { resetTokenHash }, select: { id: true } });
    if (!user) return null;
    const passwordHash = await hashPassword(password);
    const { count } = await db.user.updateMany({
      where: { id: user.id, resetTokenHash, resetTokenExpiresAt: { gt: new Date() } },
      data: { passwordHash, ...CLEARED, ...NO_RESET_LINK },
    });
    if (count === 0) return null;
    await db.session.deleteMany({ where: { userId: user.id } });
    return user.id;
  }

  async delete(db: Prisma.TransactionClient, userId: string): Promise<void> {
    await db.user.delete({ where: { id: userId } });
  }
}
