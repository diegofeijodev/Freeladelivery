'use client';

import { Button } from '@/ui/button';
import { SplitPage } from '@/ui/split-page';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <SplitPage>
      <div className="flex flex-col items-start gap-5">
        <h1 className="type-title">Algo deu errado do nosso lado</h1>
        <p>Tente de novo em instantes.</p>
        {error.digest && <p className="text-small text-ink-2">Código do erro: {error.digest}</p>}
        <Button onClick={reset}>Tentar de novo</Button>
      </div>
    </SplitPage>
  );
}
