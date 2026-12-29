import clsx from 'clsx';

/** Desenho da placa de moto, com o que a pessoa está digitando. Só ajuda a conferir: o leitor de tela já leu o campo. */
export function PlateDrawing({ plate, commercial, className }: { plate: string; commercial: boolean; className?: string }) {
  const letters = plate.slice(0, 3).padEnd(3, '\u00a0');
  const rest = plate.slice(3, 7).padEnd(4, '\u00a0');
  return (
    <div aria-hidden className={clsx('w-48 overflow-hidden rounded-sm border-2 border-ink bg-paper select-none', className)}>
      <p className="bg-plate-blue py-0.5 text-center text-small font-semibold text-paper">BRASIL</p>
      <div
        className={clsx(
          'py-2 text-center font-display text-[2.5rem] leading-[2.625rem] font-semibold tabular-nums',
          commercial ? 'text-plate-red' : 'text-ink',
        )}
      >
        <p className="tracking-[0.18em] indent-[0.18em]">{letters}</p>
        <p className="tracking-[0.12em] indent-[0.12em]">{rest}</p>
      </div>
    </div>
  );
}
