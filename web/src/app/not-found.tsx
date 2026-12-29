import { ButtonLink } from '@/ui/button';
import { SplitPage } from '@/ui/split-page';

export default function NotFound() {
  return (
    <SplitPage>
      <div className="flex flex-col items-start gap-5">
        <h1 className="type-title">Não encontramos esta página</h1>
        <p>O endereço pode ter mudado.</p>
        <ButtonLink href="/">Ir para o início</ButtonLink>
      </div>
    </SplitPage>
  );
}
