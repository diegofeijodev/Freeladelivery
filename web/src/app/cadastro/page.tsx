import type { Metadata } from 'next';
import Link from 'next/link';
import { Helmet, Logo } from '@/brand/logo';
import { SignupForm } from '@/features/account/signup-form';
import { TextLink } from '@/ui/button';
import { OfflineBanner } from '@/ui/feedback';

export const metadata: Metadata = { title: 'Criar conta' };

export default function SignupPage() {
  return (
    <>
      <header data-surface="brand" className="bg-brand">
        <div className="wrap flex h-14 items-center justify-between lg:h-16">
          <Link href="/" aria-label="Freela Delivery, início" className="tap block">
            <Helmet className="h-9 w-auto lg:hidden" />
            <Logo className="h-8 w-auto max-lg:hidden" aria-hidden />
          </Link>
          <TextLink href="/entrar">Entrar</TextLink>
        </div>
      </header>
      <OfflineBanner />
      <SignupForm />
    </>
  );
}
