import type { StepCode } from './codes';

export const STEP_SLUG = {
  functions: 'funcao',
  personal: 'dados',
  license: 'cnh-e-moto',
  availability: 'disponibilidade',
  payout: 'recebimento',
  documents: 'documentos',
  review: 'revisao',
} as const satisfies Partial<Record<StepCode, string>>;
export type FormStep = keyof typeof STEP_SLUG;

export const stepOfSlug = (slug: string): FormStep | null =>
  (Object.keys(STEP_SLUG) as FormStep[]).find((step) => STEP_SLUG[step] === slug) ?? null;
export const stepPath = (step: FormStep): string => `/cadastro/${STEP_SLUG[step]}`;

/** De onde a pessoa abriu a etapa: seguindo o cadastro, pelo painel ou pelo "Alterar" da revisão. */
export type Origin = 'cadastro' | 'painel' | 'revisao';

/** Quem não é motoboy pula a etapa de CNH e moto, e a numeração segue sem buraco. */
export function stepsFor(courier: boolean): StepCode[] {
  const all: StepCode[] = ['account', 'functions', 'personal', 'license', 'availability', 'payout', 'documents', 'review'];
  return courier ? all : all.filter((step) => step !== 'license');
}

/** "Etapa 3 de 7". A conta não entra na conta das etapas. Na primeira não há total: ele depende da função. */
export function stepCount(step: FormStep, courier: boolean): string {
  const steps = stepsFor(courier).filter((code) => code !== 'account');
  const position = steps.indexOf(step) + 1;
  return position === 1 ? `Etapa ${position}` : `Etapa ${position} de ${steps.length}`;
}

export function nextStep(step: FormStep, courier: boolean): FormStep {
  const steps = stepsFor(courier);
  return (steps[steps.indexOf(step) + 1] ?? 'review') as FormStep;
}
export function previousPath(step: FormStep, courier: boolean): string {
  const steps = stepsFor(courier);
  const previous = steps[steps.indexOf(step) - 1];
  return previous === undefined || previous === 'account' ? '/painel' : stepPath(previous as FormStep);
}

interface WhoEntered {
  is_staff: boolean;
  registration: { status: string; next_step: StepCode | null } | null;
}

/** Onde a pessoa cai ao entrar. Cadastro incompleto também abre o painel: a conta já dá acesso. */
export const homePath = ({ is_staff }: Pick<WhoEntered, 'is_staff'>): string => (is_staff ? '/equipe' : '/painel');

/** "Continuar cadastro": a primeira etapa em aberto, que a API diz qual é. */
export const resumePath = (next: StepCode | null): string => stepPath(next && next !== 'account' ? next : 'review');

/**
 * O caminho de volta depois de entrar. Só aceita endereço deste site, para o link não levar a outro, e da área de quem entrou.
 * Sem caminho que sirva, a página inicial da pessoa.
 */
export function pathAfterLogin(user: WhoEntered, returnTo: string | null | undefined): string {
  const back = returnTo && /^\/(cadastro|painel|equipe)(\/|\?|$)/.test(returnTo) ? returnTo : null;
  return back && back.startsWith('/equipe') === user.is_staff ? back : homePath(user);
}
