import type { Metadata } from 'next';
import { ForgotForm } from '@/features/account/login-form';
import { BackLink } from '@/ui/button';
import { SplitPage } from '@/ui/split-page';
import { SupportButton } from '@/ui/support-button';

export const metadata: Metadata = { title: 'Esqueci a senha' };

export default function ForgotPage() {
  return (
    <SplitPage>
      <BackLink href="/entrar">Entrar</BackLink>
      <h1 className="type-title mt-6 mb-6">Esqueceu a senha?</h1>
      <ForgotForm
        supportButton={
          <SupportButton
            tone="primary"
            text="Oi, esqueci minha senha do Freela Delivery. Meu nome é "
            whatsappLabel="Pedir link pelo WhatsApp"
            emailLabel="Pedir link por e-mail"
          />
        }
      />
    </SplitPage>
  );
}
