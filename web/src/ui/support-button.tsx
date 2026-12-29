import { support } from '@/lib/site';
import { buttonClass } from './button';
import { EnvelopeSimpleIcon, WhatsappLogoIcon } from './icons';

interface Props {
  text: string;
  whatsappLabel: string;
  emailLabel?: string;
  tone?: 'primary' | 'secondary';
  className?: string;
}

/** Fala com a equipe pelo WhatsApp ou, enquanto não houver número, por e-mail. */
export function SupportButton({ text, whatsappLabel, emailLabel = 'Escrever para a equipe', tone = 'secondary', className }: Props) {
  const { href, byWhatsapp } = support(text);
  const Icon = byWhatsapp ? WhatsappLogoIcon : EnvelopeSimpleIcon;
  return (
    <a href={href} target={byWhatsapp ? '_blank' : undefined} rel="noreferrer" className={buttonClass(tone, 'normal', className)}>
      <Icon size={20} weight="bold" aria-hidden />
      {byWhatsapp ? whatsappLabel : emailLabel}
    </a>
  );
}
