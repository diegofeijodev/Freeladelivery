import { CalendarBlankIcon, CertificateIcon, IdentificationCardIcon, MotorcycleIcon, SealCheckIcon } from '@/ui/icons';

/** O que o motoboy precisa para ser aprovado. Quem decide é a API (`domain/registration/progress.ts`): mudou lá, muda aqui. */
export const COURIER_REQUIREMENTS = [
  { Icon: CalendarBlankIcon, title: '21 anos ou mais' },
  { Icon: IdentificationCardIcon, title: 'CNH na categoria A há 2 anos' },
  { Icon: SealCheckIcon, title: 'EAR na CNH', detail: 'Quer dizer "Exerce Atividade Remunerada"' },
  { Icon: CertificateIcon, title: 'Curso de motofrete, com a prova do Detran' },
  { Icon: MotorcycleIcon, title: 'Moto com documento em dia', detail: 'Sua, alugada ou emprestada' },
];
