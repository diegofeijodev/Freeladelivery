import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ENV, Env, allowedOrigins } from '../config/env';
import { AppError } from '../errors/app-error';
import { isForgedWrite } from '../http/origin';
import { AUDIENCE, Audience, AuthedRequest, IS_PUBLIC } from './auth.decorators';
import { SessionService, readToken } from './session.service';

/** Vale para todas as rotas. Sem `@Public()`, exige sessão; com `@StaffOnly()` ou `@ProfessionalOnly()`, exige o papel. */
@Injectable()
export class SessionGuard implements CanActivate {
  private readonly origins: string[];

  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    @Inject(ENV) env: Env,
  ) {
    this.origins = allowedOrigins(env);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const targets = [context.getHandler(), context.getClass()];
    const credential = readToken(request);

    const viaCookie = credential?.viaCookie ?? false;
    if (isForgedWrite({ method: request.method, origin: request.headers.origin, viaCookie }, this.origins)) {
      throw new AppError(403, 'ORIGIN_NOT_ALLOWED', 'Este pedido veio de outro site. Abra o Freela Delivery e tente de novo.');
    }
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const user = credential && (await this.sessions.find(credential.token));
    if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Entre na sua conta para continuar.');
    request.user = user;

    const audience = this.reflector.getAllAndOverride<Audience | undefined>(AUDIENCE, targets);
    if (audience && (audience === 'staff') !== user.isStaff) {
      throw new AppError(403, 'FORBIDDEN', 'Você não tem acesso a esta página.');
    }
    return true;
  }
}
