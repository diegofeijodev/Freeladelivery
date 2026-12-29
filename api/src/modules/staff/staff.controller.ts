import { Controller, Get, HttpCode, Post, Put, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { CurrentUser, SignedInUser, StaffOnly } from '../../common/auth/auth.decorators';
import { sendCsv, sendFile } from '../../common/http/file-response';
import { PerMinute } from '../../common/http/limits';
import { DocumentKindParam, UuidParam } from '../../common/http/params';
import { ZodBody, ZodQuery } from '../../common/http/zod';
import { todaySp } from '../../domain/dates';
import type { DocumentKind } from '../../domain/registration/codes';
import { AuditService } from '../audit/audit.service';
import { DocumentsService } from '../registration/documents.service';
import { DecisionBody, ReviewBody, ReviewService, decisionBody, reviewBody } from '../registration/review.service';
import { ExportQuery, ListQuery, StaffService, exportQuery, listQuery } from './staff.service';

@StaffOnly()
@Controller('v1/staff')
export class StaffController {
  constructor(
    private readonly staff: StaffService,
    private readonly review: ReviewService,
    private readonly documents: DocumentsService,
    private readonly audit: AuditService,
  ) {}

  @Get('summary')
  summary() {
    return this.staff.summary();
  }

  @Get('registrations')
  list(@ZodQuery(listQuery) query: ListQuery) {
    return this.staff.list(query);
  }

  @PerMinute(5)
  @Get('registrations/export')
  async export(@CurrentUser() user: SignedInUser, @ZodQuery(exportQuery) query: ExportQuery, @Res() reply: FastifyReply) {
    return sendCsv(reply, `profissionais-${todaySp()}.csv`, await this.staff.export(user.id, query));
  }

  @Get('registrations/:id')
  file(@UuidParam() id: string) {
    return this.staff.file(id);
  }

  /** Cada abertura fica registrada com quem abriu. */
  @Get('registrations/:id/documents/:kind')
  async openDocument(
    @CurrentUser() user: SignedInUser,
    @UuidParam() id: string,
    @DocumentKindParam() kind: DocumentKind,
    @Res() reply: FastifyReply,
  ) {
    const file = await this.documents.open(id, kind);
    await this.audit.record({ action: 'document_viewed', actorId: user.id, subjectId: id, data: { kind } });
    return sendFile(reply, file);
  }

  @Put('registrations/:id/documents/:kind/review')
  async reviewDocument(
    @CurrentUser() user: SignedInUser,
    @UuidParam() id: string,
    @DocumentKindParam() kind: DocumentKind,
    @ZodBody(reviewBody) body: ReviewBody,
  ) {
    await this.review.reviewDocument(user.id, id, kind, body);
    return this.staff.file(id);
  }

  @HttpCode(200)
  @Post('registrations/:id/decision')
  async decide(@CurrentUser() user: SignedInUser, @UuidParam() id: string, @ZodBody(decisionBody) body: DecisionBody) {
    await this.review.decide(user.id, id, body);
    return this.staff.file(id);
  }

  @PerMinute(10)
  @Post('registrations/:id/password-link')
  createPasswordLink(@CurrentUser() user: SignedInUser, @UuidParam() id: string) {
    return this.staff.createPasswordLink(user.id, id);
  }
}
