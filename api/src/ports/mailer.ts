export const MAILER = Symbol('MAILER');

export interface Mailer {
  /** Falso quando não há provedor: a tela manda a pessoa pedir o link à equipe, e nenhum link é gerado. */
  readonly canDeliver: boolean;
  sendPasswordReset(to: string, link: string): Promise<void>;
}
