import type { Metadata } from 'next';
import { ResetForm } from '@/features/account/reset-form';
import { SplitPage } from '@/ui/split-page';

export const metadata: Metadata = { title: 'Senha nova', robots: { index: false } };

export default function ResetPage() {
  return (
    <SplitPage>
      <ResetForm />
    </SplitPage>
  );
}
