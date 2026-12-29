import { Controller, Get, HttpCode, Ip, Post, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { CurrentUser, ProfessionalOnly, Public, SignedInUser } from '../../common/auth/auth.decorators';
import { SessionService, readToken } from '../../common/auth/session.service';
import { PerMinute } from '../../common/http/limits';
import { ZodBody } from '../../common/http/zod';
import {
  AuthService,
  LoginBody,
  ResetBody,
  SignedIn,
  SignupBody,
  deleteBody,
  forgotBody,
  loginBody,
  resetBody,
  signupBody,
} from './auth.service';

@Controller('v1')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
  ) {}

  @Public()
  @PerMinute(10)
  @Post('auth/signup')
  async signup(@ZodBody(signupBody) body: SignupBody, @Ip() ip: string, @Res({ passthrough: true }) reply: FastifyReply) {
    const { created, ...signedIn } = await this.auth.signup(body, ip);
    reply.status(created ? 201 : 200);
    return this.enter(reply, signedIn);
  }

  @Public()
  @PerMinute(10)
  @HttpCode(200)
  @Post('auth/login')
  async login(@ZodBody(loginBody) body: LoginBody, @Res({ passthrough: true }) reply: FastifyReply) {
    return this.enter(reply, await this.auth.login(body));
  }

  @Public()
  @HttpCode(204)
  @Post('auth/logout')
  async logout(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply): Promise<void> {
    const credential = readToken(request);
    if (credential) await this.sessions.close(credential.token);
    this.sessions.clearCookie(reply);
  }

  @Get('auth/me')
  me(@CurrentUser() user: SignedInUser) {
    return this.auth.me(user.id);
  }

  @Public()
  @PerMinute(5)
  @HttpCode(200)
  @Post('auth/forgot-password')
  forgotPassword(@ZodBody(forgotBody) { identifier }: z.infer<typeof forgotBody>) {
    return this.auth.forgotPassword(identifier);
  }

  @Public()
  @PerMinute(10)
  @HttpCode(200)
  @Post('auth/reset-password')
  async resetPassword(@ZodBody(resetBody) body: ResetBody, @Res({ passthrough: true }) reply: FastifyReply) {
    return this.enter(reply, await this.auth.resetPassword(body));
  }

  /** POST e não DELETE: o corpo leva a senha, e parte dos servidores no caminho descarta corpo em DELETE. */
  @ProfessionalOnly()
  @PerMinute(5)
  @HttpCode(204)
  @Post('account/delete')
  async deleteAccount(
    @CurrentUser() user: SignedInUser,
    @ZodBody(deleteBody) { password }: z.infer<typeof deleteBody>,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    await this.auth.deleteAccount(user.id, password);
    this.sessions.clearCookie(reply);
  }

  private enter(reply: FastifyReply, { session, body }: SignedIn) {
    this.sessions.setCookie(reply, session);
    return body;
  }
}
