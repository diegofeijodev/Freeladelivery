import type { Metadata } from 'next';
import { LoginForm } from '@/features/account/login-form';
import { SplitPage } from '@/ui/split-page';

export const metadata: Metadata = { title: 'Entrar' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ voltar?: string | string[] }> }) {
  const { voltar } = await searchParams;
  return (
    <SplitPage>
      <LoginForm returnTo={typeof voltar === 'string' ? voltar : null} />
    </SplitPage>
  );
}
