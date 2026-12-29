import { Logo } from '@/brand/logo';
import { today } from '@/lib/dates';
import { TextLink } from './button';

/** Só do servidor. Termos e privacidade ficam prontos na montagem: se o navegador calculasse o ano, em janeiro ele não bateria com a página. */
export function SiteFooter() {
  return (
    <footer data-surface="ink" className="bg-ink text-paper">
      <div className="wrap flex flex-col gap-8 py-12 xl:flex-row xl:items-center xl:justify-between">
        <Logo className="h-10 w-auto self-start text-brand" />
        <nav aria-label="Rodapé" className="flex flex-col items-start gap-5 lg:flex-row lg:gap-8">
          <TextLink href="/restaurantes">Para restaurantes</TextLink>
          <TextLink href="/termos">Termos de uso</TextLink>
          <TextLink href="/privacidade">Política de privacidade</TextLink>
          <a
            href="https://www.instagram.com/freeladelivery"
            rel="noreferrer"
            target="_blank"
            className="tap font-semibold underline underline-offset-4"
          >
            @freeladelivery no Instagram
          </a>
        </nav>
        <p className="text-small text-ink-2">Freela Delivery, {today().slice(0, 4)}</p>
      </div>
    </footer>
  );
}
