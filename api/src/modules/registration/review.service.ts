import { Injectable } from '@nestjs/common';
import type { AuditAction } from '@prisma/client';
import { z } from 'zod';
import { PrismaService } from '../../common/database/prisma.service';
import { AppError, notFound } from '../../common/errors/app-error';
import { body, oneOf } from '../../common/http/fields';
import { dayFromDb, todaySp } from '../../domain/dates';
import { CONFIRMABLE_REQUIREMENTS, DocumentKind, REJECT_REASONS } from '../../domain/registration/codes';
import { approvalBlockers, blockerNames, pendingOf } from '../../domain/registration/progress';
import { StaffDecision, decide } from '../../domain/registration/status';
import { AuditService } from '../audit/audit.service';
import { factsOf } from './registration.presenter';
import { RegistrationService } from './registration.service';

const REASON_MISSING = 'Escolha o motivo de cada item que precisa corrigir.';
const TEXT_MISSING = 'Escreva o motivo. A pessoa vai ler esse texto.';

/** Texto que a equipe escreve, com quebra de linha. Vazio vira nulo. */
const note = (max: number) =>
  z
    .string()
    .nullish()
    .transform((value) => value?.replace(/\r\n/g, '\n').trim() || null)
    .pipe(z.string().max(max, `Use no máximo ${max} letras.`).nullable());

export const reviewBody = body({
  document_id: z.string({ required_error: 'Diga qual arquivo.' }).uuid('Diga qual arquivo.'),
  status: oneOf(['accepted', 'rejected'], 'Diga se o documento está certo ou se precisa de outro.'),
  reason: oneOf(REJECT_REASONS, REASON_MISSING).nullish(),
  note: note(300),
}).superRefine(({ status, reason, note: text }, context) => {
  if (status === 'accepted') return;
  if (!reason) context.addIssue({ code: z.ZodIssueCode.custom, path: ['reason'], message: REASON_MISSING });
  if (reason === 'other' && !text) context.addIssue({ code: z.ZodIssueCode.custom, path: ['note'], message: TEXT_MISSING });
});
export type ReviewBody = z.infer<typeof reviewBody>;

export const decisionBody = body({
  version: z.number({ required_error: 'Diga qual versão da ficha.', invalid_type_error: 'Diga qual versão da ficha.' }).int(),
  decision: oneOf(['approve', 'request_changes', 'reject'], 'Escolha a decisão.'),
  message: note(500),
  confirmed_requirements: z.array(oneOf(CONFIRMABLE_REQUIREMENTS, 'Requisito desconhecido.')).default([]),
  note: note(500),
});
export type DecisionBody = z.infer<typeof decisionBody>;

const AUDIT_ACTION: Record<StaffDecision, AuditAction> = {
  approve: 'registration_approved',
  request_changes: 'registration_changes_requested',
  reject: 'registration_rejected',
};

const invalid = (fields: Record<string, string>) => new AppError(422, 'VALIDATION_ERROR', 'Confira os campos marcados.', fields);
const notSubmitted = () => new AppError(409, 'NOT_SUBMITTED', 'Este cadastro ainda não foi enviado.');
const registrationChanged = () =>
  new AppError(409, 'REGISTRATION_CHANGED', 'O cadastro mudou enquanto você conferia. Atualize a ficha para ver.');

/** O que a equipe faz no cadastro: conferir documento e decidir. A regra mora aqui, e não na tela. */
@Injectable()
export class ReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly registrations: RegistrationService,
    private readonly audit: AuditService,
  ) {}

  async reviewDocument(staffId: string, userId: string, kind: DocumentKind, input: ReviewBody): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const row = await this.registrations.lock(tx, userId);
      if (row.status === 'draft') throw notSubmitted();
      if (row.status === 'approved') {
        const message = 'Este cadastro já está aprovado. Para recusar um documento, peça correção primeiro.';
        throw new AppError(409, 'ALREADY_APPROVED', message);
      }
      const document = row.documents.find((d) => d.kind === kind);
      if (!document) throw notFound();
      if (document.id !== input.document_id) {
        throw new AppError(409, 'DOCUMENT_CHANGED', 'Este arquivo foi trocado enquanto você conferia. Atualize a ficha.');
      }
      const rejected = input.status === 'rejected';
      const rejectReason = rejected ? (input.reason ?? null) : null;
      await tx.document.update({
        where: { id: document.id },
        data: { status: input.status, rejectReason, note: rejected ? input.note : null, reviewedBy: staffId, reviewedAt: new Date() },
      });
      await tx.professional.update({ where: { userId }, data: { version: { increment: 1 } } });
      const data = { kind, status: input.status, reason: rejectReason };
      await this.audit.record({ action: 'document_reviewed', actorId: staffId, subjectId: userId, data }, tx);
    });
  }

  async decide(staffId: string, userId: string, input: DecisionBody): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const row = await this.registrations.lock(tx, userId);
      if (row.status === 'draft') throw notSubmitted();
      if (row.version !== input.version) throw registrationChanged();
      const next = decide(row.status, input.decision);
      if ('error' in next) throw registrationChanged();

      const facts = factsOf(row);
      const today = todaySp();
      const approving = input.decision === 'approve';
      if (approving) {
        const blockers = approvalBlockers(facts, input.confirmed_requirements, today);
        if (blockers.length > 0) {
          const fields = Object.fromEntries(blockers.map((b) => [b.code, b.staffMessage]));
          throw new AppError(409, 'APPROVAL_BLOCKED', `Ainda não dá para aprovar. Falta: ${blockerNames(blockers)}.`, fields);
        }
        const expired = facts.functions.includes('courier') && row.courier !== null && dayFromDb(row.courier.cnhExpiresOn) < today;
        if (expired && !input.note) throw invalid({ note: 'Escreva onde você viu que a CNH vale.' });
      } else if (!input.message || input.message.length < 3) {
        // Só dispensa o texto quando a pessoa vai ver no painel o documento recusado, com o motivo.
        const explained = input.decision === 'request_changes' && pendingOf(facts, today).some((p) => p.state === 'rejected');
        if (input.message || !explained) {
          throw invalid({ message: input.decision === 'reject' ? TEXT_MISSING : 'Escreva o que a pessoa precisa corrigir.' });
        }
      }

      const message = approving ? null : input.message;
      await tx.professional.update({
        where: { userId },
        data: { status: next.to, decidedAt: new Date(), decidedBy: staffId, decisionMessage: message, version: { increment: 1 } },
      });
      const data = approving ? { confirmed_requirements: input.confirmed_requirements, note: input.note } : { message };
      await this.audit.record({ action: AUDIT_ACTION[input.decision], actorId: staffId, subjectId: userId, data }, tx);
    });
  }
}
