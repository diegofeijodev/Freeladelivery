import { Logger } from '@nestjs/common';
import { Mailer } from '../ports/mailer';

/**
 * Sem provedor de e-mail decidido (docs/adr/0011). Em desenvolvimento o link sai no log. Em produção não sai nada, porque
 * quem lê o log entraria na conta de qualquer um: a equipe gera o link pela ficha e manda pelo WhatsApp.
 */
export class LogMailer implements Mailer {
  private readonly logger = new Logger('E-mail');

  constructor(readonly canDeliver: boolean) {}

  async sendPasswordReset(to: string, link: string): Promise<void> {
    if (this.canDeliver) this.logger.log(`Nova senha para ${to}: ${link}`);
  }
}
