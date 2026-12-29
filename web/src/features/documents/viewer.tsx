'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { apiBlob } from '@/lib/api';
import { Button } from '@/ui/button';
import { ArrowClockwiseIcon, MagnifyingGlassMinusIcon, MagnifyingGlassPlusIcon, XIcon } from '@/ui/icons';

/** O arquivo fica só na memória da página e some quando ninguém mais está olhando. `id` muda quando o arquivo é trocado. */
export const useDocumentFile = (path: string, id: string) =>
  useQuery({
    queryKey: ['document', path, id],
    // Sem cancelar ao sair: a equipe abre e volta, e cada pedido fica registrado como uma abertura.
    queryFn: async () => (await apiBlob(path)).blob,
    staleTime: Infinity,
    gcTime: 60_000,
    networkMode: 'always',
  });

/** Endereço temporário para mostrar o arquivo. É devolvido ao navegador quando a tela fecha. */
export function useObjectUrl(blob: Blob | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return setUrl(null);
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

const ZOOMS = [1, 1.5, 2, 3, 4];

/** Fundo preto, aproximar, afastar e girar. Não tem "baixar": a cópia da CNH sairia do nosso controle. */
export function DocumentStage({ path, id, label, extra }: { path: string; id: string; label: string; extra?: ReactNode }) {
  const file = useDocumentFile(path, id);
  const url = useObjectUrl(file.data);
  const [zoom, setZoom] = useState(0);
  const [turns, setTurns] = useState(0);
  const isPdf = file.data?.type === 'application/pdf';
  const size = `${(ZOOMS[zoom] ?? 1) * 100}%`;
  const tool = 'grid size-11 place-items-center rounded-sm active:bg-ink-top';
  return (
    <div data-surface="ink" className="flex h-full min-h-0 flex-col bg-ink text-paper">
      <div className="min-h-0 flex-1 overflow-auto">
        {file.isError ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 p-6" role="alert">
            <p>O arquivo não abriu.</p>
            <Button
              tone="secondary"
              size="compact"
              className="text-ink"
              busy={file.isFetching}
              busyLabel="Abrindo"
              onClick={() => void file.refetch()}
            >
              Tentar de novo
            </Button>
          </div>
        ) : !url || !file.data ? (
          <p role="status" className="grid h-full place-items-center text-ink-2">
            Abrindo o documento
          </p>
        ) : isPdf ? (
          <iframe src={`${url}#toolbar=0&navpanes=0`} title={label} className="size-full bg-paper" />
        ) : (
          <TurnedImage blob={file.data} turns={turns} label={label} size={size} />
        )}
      </div>
      <div className="flex min-h-14 items-center justify-center gap-2 border-t border-ink-top px-2">
        {url && !isPdf && (
          <>
            <button type="button" className={tool} aria-label="Afastar" onClick={() => setZoom((z) => Math.max(0, z - 1))}>
              <MagnifyingGlassMinusIcon size={24} aria-hidden />
            </button>
            <button type="button" className={tool} aria-label="Aproximar" onClick={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))}>
              <MagnifyingGlassPlusIcon size={24} aria-hidden />
            </button>
            <button type="button" className={tool} aria-label="Girar" onClick={() => setTurns((t) => (t + 1) % 4)}>
              <ArrowClockwiseIcon size={24} aria-hidden />
            </button>
          </>
        )}
        {url && isPdf && extra && (
          <a href={url} target="_blank" rel="noreferrer" className="tap font-semibold underline underline-offset-4">
            {extra}
          </a>
        )}
      </div>
    </div>
  );
}

/** Desenha a foto já girada: girar por CSS deixaria a foto deitada cortada na rolagem. */
function TurnedImage({ blob, turns, label, size }: { blob: Blob; turns: number; label: string; size: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    createImageBitmap(blob)
      .then((image) => {
        const target = canvas.current;
        const context = target?.getContext('2d');
        if (!current || !target || !context) return image.close();
        const sideways = turns % 2 === 1;
        target.width = sideways ? image.height : image.width;
        target.height = sideways ? image.width : image.height;
        context.translate(target.width / 2, target.height / 2);
        context.rotate((turns * Math.PI) / 2);
        context.drawImage(image, -image.width / 2, -image.height / 2);
        image.close();
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [blob, turns]);
  if (failed) return <p className="grid h-full place-items-center">O arquivo não abriu. Tente de novo.</p>;
  return <canvas ref={canvas} role="img" aria-label={label} style={{ width: size, height: size }} className="block object-contain" />;
}

/** Visor em tela cheia, para a própria pessoa ver o que enviou. */
export function DocumentDialog({ path, id, label, onClose }: { path: string; id: string; label: string; onClose: () => void }) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          data-surface="ink"
          className="fixed inset-0 z-50 flex flex-col bg-ink text-paper outline-none"
        >
          <div className="flex min-h-14 items-center justify-between gap-4 pr-2 pl-4">
            <Dialog.Title className="font-semibold">{label}</Dialog.Title>
            <Dialog.Close className="grid size-11 place-items-center rounded-sm active:bg-ink-top" aria-label="Fechar">
              <XIcon size={24} aria-hidden />
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1">
            <DocumentStage path={path} id={id} label={label} extra="Abrir em outra aba" />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
