import { Controller, Delete, Get, HttpCode, Ip, Patch, Post, Put, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type {} from '@fastify/multipart';
import { CurrentUser, ProfessionalOnly, SignedInUser } from '../../common/auth/auth.decorators';
import { AppError } from '../../common/errors/app-error';
import { sendFile } from '../../common/http/file-response';
import { AtOnce, PerMinute } from '../../common/http/limits';
import { DocumentKindParam } from '../../common/http/params';
import { ZodBody } from '../../common/http/zod';
import type { DocumentKind } from '../../domain/registration/codes';
import { DocumentsService } from './documents.service';
import {
  AccountPatch,
  AvailabilityBody,
  FunctionsBody,
  LicenseBody,
  PayoutBody,
  PersonalBody,
  accountPatch,
  availabilityBody,
  functionsBody,
  licenseBody,
  payoutBody,
  personalBody,
} from './registration.schemas';
import { RegistrationService } from './registration.service';

/** O cadastro sai sempre da sessão. Nenhuma rota daqui recebe id: uma pessoa não alcança o cadastro de outra. */
@ProfessionalOnly()
@Controller('v1/registration')
export class RegistrationController {
  private readonly uploads = new AtOnce(12, 6);

  constructor(
    private readonly registrations: RegistrationService,
    private readonly documents: DocumentsService,
  ) {}

  @Get()
  get(@CurrentUser() user: SignedInUser) {
    return this.registrations.get(user.id);
  }

  @PerMinute(10)
  @Patch('account')
  updateAccount(@CurrentUser() user: SignedInUser, @ZodBody(accountPatch) body: AccountPatch, @Ip() ip: string) {
    return this.registrations.updateAccount(user.id, body, ip);
  }

  @Put('functions')
  setFunctions(@CurrentUser() user: SignedInUser, @ZodBody(functionsBody) body: FunctionsBody) {
    return this.registrations.setFunctions(user.id, body);
  }

  @PerMinute(20)
  @Put('personal')
  setPersonal(@CurrentUser() user: SignedInUser, @ZodBody(personalBody) body: PersonalBody) {
    return this.registrations.setPersonal(user.id, body);
  }

  @Put('license')
  setLicense(@CurrentUser() user: SignedInUser, @ZodBody(licenseBody) body: LicenseBody) {
    return this.registrations.setLicense(user.id, body);
  }

  @Put('availability')
  setAvailability(@CurrentUser() user: SignedInUser, @ZodBody(availabilityBody) body: AvailabilityBody) {
    return this.registrations.setAvailability(user.id, body);
  }

  @Put('payout')
  setPayout(@CurrentUser() user: SignedInUser, @ZodBody(payoutBody) body: PayoutBody) {
    return this.registrations.setPayout(user.id, body);
  }

  @HttpCode(200)
  @Post('submit')
  submit(@CurrentUser() user: SignedInUser) {
    return this.registrations.submit(user.id);
  }

  @PerMinute(20)
  @Put('documents/:kind')
  async putDocument(@CurrentUser() user: SignedInUser, @DocumentKindParam() kind: DocumentKind, @Req() request: FastifyRequest) {
    if (!request.isMultipart()) throw new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Este arquivo não serve. Envie foto JPG ou PNG, ou PDF.');
    return this.uploads.run(user.id, async () => {
      const file = await request.file();
      if (!file || file.fieldname !== 'file') {
        throw new AppError(422, 'VALIDATION_ERROR', 'Confira os campos marcados.', { file: 'Escolha um arquivo.' });
      }
      return this.documents.put(user.id, kind, await file.toBuffer());
    });
  }

  @Get('documents/:kind')
  async openDocument(@CurrentUser() user: SignedInUser, @DocumentKindParam() kind: DocumentKind, @Res() reply: FastifyReply) {
    return sendFile(reply, await this.documents.open(user.id, kind));
  }

  @Delete('documents/:kind')
  removeDocument(@CurrentUser() user: SignedInUser, @DocumentKindParam() kind: DocumentKind) {
    return this.documents.remove(user.id, kind);
  }
}
