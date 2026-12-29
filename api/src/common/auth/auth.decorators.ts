import { ExecutionContext, SetMetadata, createParamDecorator } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

export const IS_PUBLIC = 'isPublic';
export const AUDIENCE = 'audience';

/** Rota sem login. Sem este decorador, toda rota exige sessão. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Rota só da equipe do Freela Delivery. */
export const StaffOnly = () => SetMetadata(AUDIENCE, 'staff' satisfies Audience);
/** Rota de quem tem cadastro de profissional. Conta da equipe não entra: ela não tem cadastro. */
export const ProfessionalOnly = () => SetMetadata(AUDIENCE, 'professional' satisfies Audience);

export type Audience = 'staff' | 'professional';

export interface SignedInUser {
  id: string;
  isStaff: boolean;
  sessionId: string;
}

export type AuthedRequest = FastifyRequest & { user?: SignedInUser };

export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext): SignedInUser => {
  const { user } = context.switchToHttp().getRequest<AuthedRequest>();
  if (!user) throw new Error('CurrentUser usado em rota pública.');
  return user;
});
