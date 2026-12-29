import clsx from 'clsx';
import { CheckCircleIcon, CircleDashedIcon, ClockIcon, WarningCircleIcon, XCircleIcon } from './icons';

export type RegistrationStatus = 'draft' | 'submitted' | 'changes_requested' | 'approved' | 'rejected';

export const STATUS = {
  draft: { label: 'Incompleto', tone: 'bg-neutral-bg text-neutral', text: 'text-neutral', Icon: CircleDashedIcon },
  submitted: { label: 'Em análise', tone: 'bg-info-bg text-info', text: 'text-info', Icon: ClockIcon },
  changes_requested: { label: 'Precisa corrigir', tone: 'bg-warning-bg text-warning', text: 'text-warning', Icon: WarningCircleIcon },
  approved: { label: 'Aprovado', tone: 'bg-success-bg text-success', text: 'text-success', Icon: CheckCircleIcon },
  rejected: { label: 'Recusado', tone: 'bg-danger-bg text-danger', text: 'text-danger', Icon: XCircleIcon },
} as const;

export function StatusBadge({ status, className }: { status: RegistrationStatus; className?: string }) {
  const { label, tone, Icon } = STATUS[status];
  return (
    <span
      className={clsx(
        'inline-flex h-6 items-center gap-1 rounded-full pr-2.5 pl-1.5 text-small font-semibold whitespace-nowrap',
        tone,
        className,
      )}
    >
      <Icon size={16} weight="fill" aria-hidden />
      {label}
    </span>
  );
}
