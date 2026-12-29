'use client';

import clsx from 'clsx';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { DOCUMENT_LABEL, findDocument, rejectionText, type DocumentKind, type Registration } from '@/features/registration/codes';
import { uploadDocument, useKeepRegistration, useRecheckRegistration } from '@/features/registration/data';
import { ApiError } from '@/lib/api';
import { sentOn } from '@/lib/dates';
import { shrinkImage } from '@/lib/shrink-image';
import { Button, TextButton } from '@/ui/button';
import { FieldError } from '@/ui/field';
import { CameraIcon, CheckCircleIcon, CircleNotchIcon, FileArrowUpIcon, FilePdfIcon, WarningCircleIcon } from '@/ui/icons';
import { DocumentDialog, useObjectUrl } from './viewer';

const MAX_BYTES = 10 * 1024 * 1024;
const PHOTO = 'image/jpeg,image/png';
const ACCEPT: Record<DocumentKind, string> = {
  face_photo: 'image/*',
  cnh_digital: 'application/pdf',
  cnh_front: 'image/*',
  cnh_back: 'image/*',
  crlv: `application/pdf,${PHOTO},image/*`,
  course_proof: `application/pdf,${PHOTO},image/*`,
};
const FAILED = 'O envio parou no meio. Toque em "Tentar de novo".';
const UNREADABLE = 'Não conseguimos abrir esta foto. Tire uma nova pelo botão "Tirar foto".';

type State =
  | { phase: 'idle'; error?: string }
  | { phase: 'preparing' }
  | { phase: 'checking'; file: File }
  | { phase: 'sending'; file: File; percent: number }
  | { phase: 'failed'; file: File; error: string };

/** Confere no aparelho o que dá para conferir antes de gastar internet. */
async function prepare(kind: DocumentKind, picked: File): Promise<File | string> {
  if (picked.size === 0) return 'Este arquivo veio vazio. Escolha de novo.';
  const isImage = picked.type.startsWith('image/');
  const isPdf = picked.type === 'application/pdf' || /\.pdf$/i.test(picked.name);
  if (kind === 'cnh_digital' && !isPdf) return 'Aqui precisa ser o PDF. Se você só tem foto, toque em "Vou tirar foto".';
  if (!isImage && !isPdf) return 'Este arquivo não serve. Envie foto JPG ou PNG, ou PDF.';
  if (isPdf && !ACCEPT[kind].includes('pdf')) return 'Aqui precisa ser uma foto. Toque em "Tirar foto".';
  const file = await shrinkImage(picked);
  if (isImage && file === picked && !PHOTO.includes(picked.type)) return UNREADABLE;
  return file.size > MAX_BYTES ? 'O arquivo passa de 10 MB. Tire uma foto do documento e envie no lugar dele.' : file;
}

/** O botão tocado some na fase seguinte e o foco cairia no começo da página. Leva para o que apareceu no lugar dele. */
function followFocus(box: HTMLElement | null) {
  if (document.activeElement !== document.body) return;
  const next = [...(box?.querySelectorAll<HTMLElement>('[data-next]') ?? [])].find((element) => element.offsetParent !== null);
  next?.focus({ preventScroll: true });
}

interface Props {
  registration: Registration;
  kind: DocumentKind;
  /** Avisa antes de mandar um cadastro aprovado de volta para análise. Devolve se pode seguir. */
  beforeChange: () => Promise<boolean>;
  /** No painel aparece a situação da conferência e o "Ver". */
  detailed?: boolean;
  title?: string;
}

/** Um documento: escolher, conferir se dá para ler, enviar e trocar. */
export function DocumentUpload({ registration, kind, beforeChange, detailed = false, title }: Props) {
  const keep = useKeepRegistration();
  const recheck = useRecheckRegistration();
  const [state, setState] = useState<State>({ phase: 'idle' });
  const [replacing, setReplacing] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [sentFile, setSentFile] = useState<File>();
  /** O documento que valia quando a pessoa cancelou um envio. */
  const [cancelled, setCancelled] = useState<{ id?: string }>();
  const camera = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const acted = useRef(false);
  const cancel = useRef<AbortController>(null);
  // Por aqui, e não direto, para a sessão vencida mandar entrar como nas outras chamadas.
  const upload = useMutation({
    mutationFn: ({ file, signal }: { file: File; signal: AbortSignal }) =>
      uploadDocument(kind, file, { signal, onProgress: (percent) => setState({ phase: 'sending', file, percent }) }),
  });

  // Só depois de um toque neste bloco: o fim do envio não puxa quem já foi para outro.
  useEffect(() => {
    if (acted.current) followFocus(box.current);
    acted.current = false;
  }, [state.phase, replacing]);
  const go = (next: State) => {
    acted.current = true;
    setState(next);
  };
  const replace = (on: boolean) => {
    acted.current = true;
    setReplacing(on);
  };

  const document = findDocument(registration, kind);
  const label = DOCUMENT_LABEL[kind];
  const local = 'file' in state ? state.file : sentFile;
  const preview = useObjectUrl(local?.type.startsWith('image/') ? local : undefined);
  const rejected = document?.status === 'rejected';
  const choosing = state.phase === 'idle' && (!document || rejected || replacing);
  // O cancelamento chegou tarde e a API já tinha guardado o arquivo novo: sai da troca, que mostraria a foto antiga.
  if (cancelled && document && document.id !== cancelled.id) {
    setCancelled(undefined);
    setReplacing(false);
    setSentFile(undefined);
  }
  const onlyPdf = kind === 'cnh_digital';

  const send = async (file: File) => {
    if (!(await beforeChange())) return go({ phase: 'idle' });
    const abort = new AbortController();
    cancel.current = abort;
    setCancelled(undefined);
    go({ phase: 'sending', file, percent: 0 });
    try {
      keep(await upload.mutateAsync({ file, signal: abort.signal }));
      setSentFile(file);
      setReplacing(false);
      setState({ phase: 'idle' });
    } catch (error) {
      if (abort.signal.aborted) {
        setCancelled({ id: document?.id });
        recheck();
        return go({ phase: 'idle' });
      }
      const known = error instanceof ApiError && !error.offline ? (error.fields.file ?? error.message) : FAILED;
      setState({ phase: 'failed', file, error: known });
    }
  };

  const pick = async (picked: File | undefined) => {
    if (!picked) return;
    go({ phase: 'preparing' });
    const file = await prepare(kind, picked);
    if (typeof file === 'string') return go({ phase: 'idle', error: file });
    // PDF já sai legível; foto a pessoa confere antes, que é mais barato do que a equipe pedir de novo.
    if (file.type.startsWith('image/')) go({ phase: 'checking', file });
    else void send(file);
  };
  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    void pick(event.target.files?.[0]);
    event.target.value = '';
  };
  const inputs = (
    <>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture={kind === 'face_photo' ? 'user' : 'environment'}
        onChange={onPick}
        className="hidden"
        aria-hidden
        tabIndex={-1}
      />
      <input
        ref={files}
        type="file"
        accept={ACCEPT[kind]}
        onChange={onPick}
        className="hidden"
        aria-hidden
        tabIndex={-1}
        data-kind={kind}
      />
    </>
  );

  const choose = {
    icon: <FileArrowUpIcon size={20} weight="bold" aria-hidden />,
    onClick: () => files.current?.click(),
    children: ACCEPT[kind] === 'image/*' ? 'Escolher uma foto' : 'Escolher arquivo',
  };

  if (state.phase === 'checking') {
    return (
      <div ref={box}>
        {/* eslint-disable-next-line @next/next/no-img-element -- arquivo local, ainda não enviado */}
        {preview && <img src={preview} alt={`Prévia: ${label}`} className="max-h-[60dvh] w-full rounded-sm bg-ink object-contain" />}
        <p data-next tabIndex={-1} className="mt-3 mb-3 font-semibold">
          Dá para ler tudo?
        </p>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
          <Button className="w-full sm:w-auto" onClick={() => void send(state.file)}>
            Usar esta foto
          </Button>
          <TextButton onClick={() => go({ phase: 'idle' })}>Escolher outra</TextButton>
        </div>
        {inputs}
      </div>
    );
  }

  const status =
    document &&
    {
      sent: {
        text: detailed ? sentOn(document.uploaded_at) : 'Enviado',
        Icon: CheckCircleIcon,
        tone: detailed ? 'text-ink-2' : 'text-success',
      },
      accepted: { text: 'Conferido', Icon: CheckCircleIcon, tone: 'text-success' },
      rejected: { text: 'Precisa trocar', Icon: WarningCircleIcon, tone: 'text-warning' },
    }[document.status];
  const showSent = state.phase === 'idle' && document && !rejected && !replacing;

  return (
    <div
      ref={box}
      onDragOver={(event) => {
        if (!choosing) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (choosing) void pick(event.dataTransfer.files[0]);
      }}
      className={clsx('rounded-sm', dragging && 'outline-2 outline-offset-8 outline-ink outline-dashed')}
    >
      <div className="flex items-center gap-4">
        {(preview || (document && !choosing) || state.phase === 'sending' || state.phase === 'failed') && (
          <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-sm bg-fill-2">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- arquivo local
              <img src={preview} alt="" className="size-full object-cover" />
            ) : local?.type === 'application/pdf' || document?.mime_type === 'application/pdf' ? (
              <FilePdfIcon size={28} aria-hidden />
            ) : (
              <CameraIcon size={28} aria-hidden />
            )}
          </span>
        )}
        <div className="min-w-0 flex-1">
          {title && <p className="font-semibold">{title}</p>}
          <div role="status" tabIndex={-1} data-next={choosing ? undefined : ''}>
            {state.phase === 'preparing' && (
              <p className="flex items-center gap-2 text-ink-2">
                <CircleNotchIcon size={18} weight="bold" className="animate-spin" aria-hidden />
                Abrindo o arquivo
              </p>
            )}
            {state.phase === 'sending' && (
              <>
                {/* Leitor de tela ouve só o começo e o fim, e não cada 1%. */}
                <p>
                  <span aria-hidden>Enviando {state.percent}%</span>
                  <span className="sr-only">Enviando</span>
                </p>
                <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-xs bg-fill-2">
                  <span
                    className="block h-full origin-left bg-ink transition-transform"
                    style={{ transform: `scaleX(${state.percent / 100})` }}
                  />
                </span>
              </>
            )}
            {(showSent || (rejected && state.phase === 'idle')) && status && (
              <p key={document?.id} className={clsx('flex animate-settle items-center gap-1.5 font-semibold', status.tone)}>
                <status.Icon size={20} weight="fill" aria-hidden />
                {status.text}
              </p>
            )}
            {rejected && state.phase === 'idle' && <p className="mt-1">{rejectionText(kind, document.reject_reason, document.note)}</p>}
            {!document && detailed && state.phase === 'idle' && <p className="text-ink-2">Falta enviar</p>}
          </div>
        </div>
        {/* Em 100% o arquivo já chegou: cancelar não desfaria. */}
        {state.phase === 'sending' && state.percent < 100 && (
          <TextButton className="shrink-0" onClick={() => cancel.current?.abort()} aria-label={`Cancelar o envio: ${label}`}>
            Cancelar
          </TextButton>
        )}
        {showSent && (
          <div className="flex shrink-0 gap-6">
            {detailed && <TextButton onClick={() => setViewing(true)}>Ver</TextButton>}
            <TextButton onClick={() => replace(true)} aria-label={`Trocar: ${label}`}>
              Trocar
            </TextButton>
          </div>
        )}
      </div>

      {state.phase === 'failed' && (
        <div className="mt-3 flex flex-col items-start gap-3" role="alert">
          <FieldError>{state.error}</FieldError>
          <div className="flex flex-wrap items-center gap-6">
            <Button size="compact" tone="secondary" onClick={() => void send(state.file)}>
              Tentar de novo
            </Button>
            <TextButton onClick={() => go({ phase: 'idle' })}>Escolher outro arquivo</TextButton>
          </div>
        </div>
      )}
      {state.phase === 'idle' && state.error && (
        <div className="mt-3" role="alert">
          <FieldError>{state.error}</FieldError>
        </div>
      )}
      {choosing && (
        <div className={clsx('flex flex-wrap items-center gap-3', (title || rejected || detailed || state.error) && 'mt-3')}>
          {onlyPdf ? (
            <Button
              data-next
              size="compact"
              icon={<FilePdfIcon size={20} weight="bold" aria-hidden />}
              onClick={() => files.current?.click()}
            >
              Escolher PDF
            </Button>
          ) : (
            <>
              {/* Câmera só onde há toque. No computador, "Escolher arquivo" é o botão principal. */}
              <Button
                data-next
                size="compact"
                className="not-pointer-coarse:hidden"
                icon={<CameraIcon size={20} weight="bold" aria-hidden />}
                onClick={() => camera.current?.click()}
              >
                Tirar foto
              </Button>
              <Button size="compact" tone="secondary" className="not-pointer-coarse:hidden" {...choose} />
              <Button data-next size="compact" className="pointer-coarse:hidden" {...choose} />
            </>
          )}
          {replacing && <TextButton onClick={() => replace(false)}>Deixar como está</TextButton>}
        </div>
      )}
      {inputs}
      {viewing && document && (
        <DocumentDialog path={`/v1/registration/documents/${kind}`} id={document.id} label={label} onClose={() => setViewing(false)} />
      )}
    </div>
  );
}
