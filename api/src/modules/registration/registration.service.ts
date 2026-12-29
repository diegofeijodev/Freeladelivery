import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/database/prisma.service';
import { AppError, notFound } from '../../common/errors/app-error';
import { uniqueViolation } from '../../common/errors/unique';
import { dayFromDb, dayToDb, todaySp } from '../../domain/dates';
import { STEP_LABEL, StepCode, hasCategoryA } from '../../domain/registration/codes';
import { nextStepOf, stepsOf, tooYoungForCategoryA } from '../../domain/registration/progress';
import { submit } from '../../domain/registration/status';
import { AccountsService } from '../accounts/accounts.service';
import { AuditService } from '../audit/audit.service';
import { PlacesService } from '../places/places.service';
import { FACTS_SELECT, REGISTRATION_INCLUDE, RegistrationRow, RegistrationWire, factsOf, registrationWire } from './registration.presenter';
import {
  AccountPatch,
  AvailabilityBody,
  FunctionsBody,
  LicenseBody,
  PayoutBody,
  PersonalBody,
  RADIUS_REQUIRED,
} from './registration.schemas';

export interface NewRegistration {
  cityId: number;
  cpf: string;
  cep: string;
  whatsappOptIn: boolean;
  source: string | null;
}

export interface Change {
  data?: Prisma.ProfessionalUncheckedUpdateInput;
  /** Etapas cujo dado já conferido mudou de fato. Em cadastro aprovado, devolvem para a análise. */
  reviewed?: StepCode[];
}

const BIRTH_AFTER_CATEGORY_A =
  'Com este nascimento, você teria tirado a categoria A antes dos 18 anos. Confira o ano, ou corrija antes a data em "CNH e moto".';

const invalid = (fields: Record<string, string>) => new AppError(422, 'VALIDATION_ERROR', 'Confira os campos marcados.', fields);
export const registrationRejected = () =>
  new AppError(409, 'REGISTRATION_REJECTED', 'Seu cadastro não foi aprovado. Fale com a equipe se quiser rever.');
const CPF_TAKEN = 'Este CPF já está em outro cadastro. Se ele é seu, entre na outra conta ou fale com a equipe.';
const cpfTaken = () => new AppError(409, 'CPF_TAKEN', CPF_TAKEN, { cpf: CPF_TAKEN });
export const notCourier = () => invalid({ _: 'Marque a função motoboy antes de preencher a CNH.' });

/** Dono de `professionals` e `courier_profiles`. Toda escrita passa por `write`. */
@Injectable()
export class RegistrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: AccountsService,
    private readonly audit: AuditService,
    private readonly places: PlacesService,
  ) {}

  /** A conta já nasce com o CPF e o CEP. O resto vem nas etapas. */
  async createFor(db: Prisma.TransactionClient, userId: string, data: NewRegistration): Promise<void> {
    try {
      await db.professional.create({ data: { userId, ...data } });
    } catch (error) {
      throw uniqueViolation(error) ? cpfTaken() : error;
    }
  }

  async stateOf(userId: string) {
    const row = await this.prisma.professional.findUnique({ where: { userId }, select: FACTS_SELECT });
    return row && { status: row.status, next_step: nextStepOf(factsOf(row)) };
  }

  async load(userId: string, db: Prisma.TransactionClient = this.prisma): Promise<RegistrationRow> {
    const row = await db.professional.findUnique({ where: { userId }, include: REGISTRATION_INCLUDE });
    if (!row) throw notFound();
    return row;
  }

  async get(userId: string): Promise<RegistrationWire> {
    return registrationWire(await this.load(userId), todaySp(), 'professional');
  }

  /** Trava a linha até o fim da transação: duas escritas no mesmo cadastro andam uma por vez. */
  async lock(db: Prisma.TransactionClient, userId: string): Promise<RegistrationRow> {
    await db.$queryRaw`SELECT 1 FROM professionals WHERE user_id = ${userId}::uuid FOR UPDATE`;
    return this.load(userId, db);
  }

  /**
   * Caminho único das escritas da pessoa: trava, confere a situação, grava, soma 1 em `version` e, se o cadastro estava
   * aprovado e um dado conferido mudou, volta para a análise.
   */
  async write(
    userId: string,
    change: (tx: Prisma.TransactionClient, row: RegistrationRow) => Promise<Change>,
    { evenRejected = false } = {},
  ): Promise<RegistrationWire> {
    const row = await this.prisma.$transaction(async (tx) => {
      const current = await this.lock(tx, userId);
      if (current.status === 'rejected' && !evenRejected) throw registrationRejected();
      const { data = {}, reviewed = [] } = await change(tx, current);
      const returned = current.status === 'approved' && reviewed.length > 0;
      if (returned) {
        await this.audit.record({ action: 'registration_returned', actorId: null, subjectId: userId, data: { changed: reviewed } }, tx);
      }
      return tx.professional.update({
        where: { userId },
        data: {
          ...data,
          version: { increment: 1 },
          ...(returned && { status: 'submitted', submittedAt: new Date(), decisionMessage: null }),
        },
        include: REGISTRATION_INCLUDE,
      });
    });
    return registrationWire(row, todaySp(), 'professional');
  }

  async updateAccount(userId: string, patch: AccountPatch, ip: string): Promise<RegistrationWire> {
    const { user } = await this.load(userId);
    const changesLogin = (patch.whatsapp ?? user.whatsapp) !== user.whatsapp || (patch.email ?? user.email) !== user.email;
    if (changesLogin) {
      if (!patch.password) throw invalid({ password: 'Digite sua senha atual.' });
      await this.accounts.confirmPassword(userId, patch.password);
    }
    if (patch.city_id !== undefined) await this.places.requireCity(patch.city_id);
    const identity = { name: patch.name, email: patch.email, whatsapp: patch.whatsapp };
    try {
      return await this.write(
        userId,
        async (tx, row) => {
          const { whatsapp } = patch;
          // Recusado muda a conta mas não o contato de emergência: barrar aqui deixaria a pessoa sem saída.
          if (whatsapp && whatsapp !== row.user.whatsapp && whatsapp === row.emergencyPhone && row.status !== 'rejected') {
            throw invalid({ whatsapp: 'Este é o telefone do seu contato de emergência. Troque o contato em "Pix e emergência" antes.' });
          }
          await this.accounts.update(tx, userId, row.user, identity);
          const optIn = patch.whatsapp_opt_in;
          if (optIn !== undefined && optIn !== row.whatsappOptIn) await this.accounts.addConsent(tx, userId, 'whatsapp', optIn, ip);
          return {
            data: { cityId: patch.city_id, whatsappOptIn: optIn },
            reviewed: patch.name !== undefined && patch.name !== row.user.name ? ['account'] : [],
          };
        },
        { evenRejected: true },
      );
    } catch (error) {
      if (uniqueViolation(error)) throw await this.accounts.takenError(identity, userId);
      throw error;
    }
  }

  setFunctions(userId: string, { functions }: FunctionsBody): Promise<RegistrationWire> {
    return this.write(userId, async (_, row) => {
      const same = functions.length === row.functions.length && functions.every((f) => row.functions.includes(f));
      return { data: { functions }, reviewed: same ? [] : ['functions'] };
    });
  }

  async setPersonal(userId: string, { cpf, birth_date, address }: PersonalBody): Promise<RegistrationWire> {
    await this.places.requireCity(address.city_id, 'address.city_id');
    const { city_id: addressCityId, ...rest } = address;
    try {
      return await this.write(userId, async (_, row) => {
        if (row.functions.includes('courier') && tooYoungForCategoryA(birth_date, dayFromDb(row.courier?.categoryASince ?? null))) {
          throw invalid({ birth_date: BIRTH_AFTER_CATEGORY_A });
        }
        return {
          data: { cpf, birthDate: dayToDb(birth_date), ...rest, addressCityId },
          reviewed: cpf === row.cpf && birth_date === dayFromDb(row.birthDate) ? [] : ['personal'],
        };
      });
    } catch (error) {
      throw uniqueViolation(error) ? cpfTaken() : error;
    }
  }

  setLicense(userId: string, { motorcycle, ...cnh }: LicenseBody): Promise<RegistrationWire> {
    const categoryASince = hasCategoryA(cnh.cnh_category) ? (cnh.category_a_since ?? null) : null;
    return this.write(userId, async (tx, row) => {
      if (!row.functions.includes('courier')) throw notCourier();
      if (tooYoungForCategoryA(dayFromDb(row.birthDate), categoryASince)) {
        throw invalid({ category_a_since: 'Nesta data você ainda não tinha 18 anos. Confira o ano.' });
      }
      const data = {
        cnhNumber: cnh.cnh_number,
        cnhCategory: cnh.cnh_category,
        cnhExpiresOn: dayToDb(cnh.cnh_expires_on),
        categoryASince: categoryASince && dayToDb(categoryASince),
        ear: cnh.ear,
        courseStatus: cnh.course_status,
        motorcycleOwnership: motorcycle.ownership,
        ownerAuthorized: motorcycle.ownership === 'own' ? null : (motorcycle.owner_authorized ?? null),
        plateUse: motorcycle.plate_use,
        motorcycleModel: motorcycle.model,
        motorcycleYear: motorcycle.year,
        plate: motorcycle.plate,
      };
      const before = row.courier;
      const same =
        before !== null && (Object.keys(data) as (keyof typeof data)[]).every((key) => String(before[key]) === String(data[key]));
      await tx.courierProfile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
      return { reviewed: same ? [] : ['license'] };
    });
  }

  setAvailability(userId: string, { slots, radius_km }: AvailabilityBody): Promise<RegistrationWire> {
    return this.write(userId, async (_, row) => {
      const courier = row.functions.includes('courier');
      if (courier && !radius_km) throw invalid(RADIUS_REQUIRED);
      return { data: { availability: slots, radiusKm: courier ? radius_km : null } };
    });
  }

  setPayout(userId: string, body: PayoutBody): Promise<RegistrationWire> {
    return this.write(userId, async (_, row) => {
      if (body.emergency_phone === row.user.whatsapp) {
        throw invalid({ emergency_phone: 'Este é o seu número. Coloque o telefone de outra pessoa.' });
      }
      const { pix_key_type: pixKeyType, pix_key: pixKey, emergency_name: emergencyName, emergency_phone: emergencyPhone } = body;
      return { data: { pixKeyType, pixKey, emergencyName, emergencyPhone } };
    });
  }

  /** Documento e requisito não impedem o envio: a equipe já tem o contato e a pessoa vê no painel o que falta. */
  async submit(userId: string): Promise<RegistrationWire> {
    const row = await this.prisma.$transaction(async (tx) => {
      const current = await this.lock(tx, userId);
      const action = submit(current.status);
      if (action === 'rejected') throw registrationRejected();
      if (action === 'already_sent') return current;
      const open = stepsOf(factsOf(current)).filter(({ code, done }) => !done && code !== 'documents' && code !== 'review');
      if (open.length > 0) {
        const fields = Object.fromEntries(open.map(({ code }) => [`step.${code}`, `Falta preencher "${STEP_LABEL[code]}".`]));
        throw new AppError(409, 'REGISTRATION_INCOMPLETE', 'Falta completar o cadastro antes de enviar.', fields);
      }
      await this.audit.record({ action: 'registration_submitted', actorId: null, subjectId: userId }, tx);
      return tx.professional.update({
        where: { userId },
        data: { status: 'submitted', submittedAt: new Date(), decisionMessage: null, version: { increment: 1 } },
        include: REGISTRATION_INCLUDE,
      });
    });
    return registrationWire(row, todaySp(), 'professional');
  }
}
