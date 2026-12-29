import type {} from '@fastify/cookie';
import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ENV, Env } from '../config/env';
import { PrismaService } from '../database/prisma.service';
import { SignedInUser } from './auth.decorators';
import { hashToken, looksLikeToken, newToken } from './token';

export const SESSION_COOKIE = 'fd_session';
const DAY_MS = 24 * 60 * 60_000;

export interface OpenedSession {
  token: string;
  expiresAt: Date;
}

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Abre a sessão e aproveita para apagar as vencidas da mesma pessoa. */
  async open(db: Prisma.TransactionClient, userId: string): Promise<OpenedSession> {
    const token = newToken();
    const expiresAt = new Date(Date.now() + this.env.SESSION_DAYS * DAY_MS);
    await db.session.deleteMany({ where: { userId, expiresAt: { lte: new Date() } } });
    await db.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
    return { token, expiresAt };
  }

  async find(token: string): Promise<SignedInUser | null> {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      select: { id: true, expiresAt: true, user: { select: { id: true, isStaff: true } } },
    });
    if (!session || session.expiresAt <= new Date()) return null;
    return { id: session.user.id, isStaff: session.user.isStaff, sessionId: session.id };
  }

  async close(token: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  setCookie(reply: FastifyReply, { token, expiresAt }: OpenedSession): void {
    reply.setCookie(SESSION_COOKIE, token, { ...this.cookieOptions(), maxAge: Math.floor((expiresAt.getTime() - Date.now()) / 1000) });
  }

  clearCookie(reply: FastifyReply): void {
    reply.clearCookie(SESSION_COOKIE, this.cookieOptions());
  }

  private cookieOptions() {
    const { NODE_ENV, COOKIE_DOMAIN } = this.env;
    return { httpOnly: true, sameSite: 'lax', path: '/', secure: NODE_ENV === 'production', domain: COOKIE_DOMAIN } as const;
  }
}

/** Token do cookie (site) ou do cabeçalho `Authorization: Bearer` (aplicativo, no futuro). */
export function readToken(request: FastifyRequest): { token: string; viaCookie: boolean } | null {
  const cookie = request.cookies?.[SESSION_COOKIE];
  if (looksLikeToken(cookie)) return { token: cookie, viaCookie: true };
  const bearer = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
  return looksLikeToken(bearer) ? { token: bearer, viaCookie: false } : null;
}
