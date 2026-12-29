import { CalendarBlankIcon, CertificateIcon, IdentificationCardIcon, MotorcycleIcon, SealCheckIcon } from '@/ui/icons';

/** O que o motoboy precisa para ser aprovado. Quem decide é a API (`domain/registration/progress.ts`): mudou lá, muda aqui. */
const REQUIREMENTS = [
  { Icon: CalendarBlankIcon, title: '21 anos ou mais' },
  { Icon: IdentificationCardIcon, title: 'CNH na categoria A há 2 anos' },
  { Icon: SealCheckIcon, title: 'EAR na CNH', detail: 'Quer dizer "Exerce Atividade Remunerada"' },
  { Icon: CertificateIcon, title: 'Curso de motofrete, com a prova do Detran' },
  { Icon: MotorcycleIcon, title: 'Moto com documento em dia', detail: 'Sua, alugada ou emprestada' },
];

const TITLE = 'O que a lei pede do motoboy';

/** Aparece só aqui, no cadastro completo de quem marcou motoboy. As páginas abertas e a criação da conta não falam disso. */
export function CourierRequirements() {
  return (
    <section aria-label={TITLE} className="rounded-md bg-fill p-4">
      <h2 className="font-semibold">{TITLE}</h2>
      <ul className="mt-3 flex flex-col gap-3">
        {REQUIREMENTS.map(({ Icon, title, detail }) => (
          <li key={title} className="flex gap-3">
            <Icon size={24} className="shrink-0" aria-hidden />
            <div>
              <p>{title}</p>
              {detail && <p className="text-small text-ink-2">{detail}</p>}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4">Falta alguma coisa? Preencha assim mesmo. O painel mostra como resolver.</p>
    </section>
  );
}
