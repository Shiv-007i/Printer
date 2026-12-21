import { useQuery } from '@tanstack/react-query';
import { FileUp, LoaderCircle } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { getShopStatus } from '@/api/auth';
import { ApiRequestError } from '@/api/client';
import { uploadPdf } from '@/api/uploads';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type State =
  { kind: 'idle'; error?: string } | { kind: 'uploading'; name: string; progress: number };

/** Drop zone and file picker. Checks the obvious things here; the server checks everything. */
export function UploadBox() {
  const navigate = useNavigate();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const abort = useRef<() => void>(() => {});
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [dragging, setDragging] = useState(false);
  const { data: shop } = useQuery({ queryKey: ['shop-status'], queryFn: getShopStatus });
  const limits = shop?.limits ?? { maxUploadMb: 25, maxPdfPages: 300, maxCopies: 50 };

  useEffect(() => () => abort.current(), []);

  function start(file: File | undefined) {
    if (!file) return;
    const looksLikePdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!looksLikePdf) {
      return setState({
        kind: 'idle',
        error: `"${file.name}" isn't a PDF. Save or export it as a PDF first.`,
      });
    }
    if (file.size > limits.maxUploadMb * 1024 * 1024) {
      return setState({
        kind: 'idle',
        error: `"${file.name}" is over ${limits.maxUploadMb} MB. Choose a smaller PDF.`,
      });
    }
    setState({ kind: 'uploading', name: file.name, progress: 0 });
    const job = uploadPdf(file, (progress) =>
      setState({ kind: 'uploading', name: file.name, progress }),
    );
    abort.current = job.abort;
    job.promise.then(
      (upload) => navigate(`/new/${upload.id}`),
      (error: unknown) => {
        if (error instanceof ApiRequestError && error.code === 'ABORTED')
          return setState({ kind: 'idle' });
        setState({
          kind: 'idle',
          error: error instanceof ApiRequestError ? error.message : 'The upload failed. Try again.',
        });
      },
    );
  }

  if (state.kind === 'uploading') {
    const percent = Math.round(state.progress * 100);
    const checking = percent >= 100;
    return (
      <div className="grid min-h-56 place-items-center rounded-xl bg-card p-8 text-center">
        <div className="w-full max-w-sm">
          <LoaderCircle
            className="mx-auto size-8 animate-spin text-primary motion-reduce:animate-none"
            aria-hidden
          />
          <p className="mt-3 truncate text-lg font-semibold">{state.name}</p>
          <p className="text-muted-foreground" aria-live="polite">
            {checking ? 'Checking your PDF…' : `Uploading… ${percent}%`}
          </p>
          <div
            role="progressbar"
            aria-label="Upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="mt-4 h-2 overflow-hidden rounded-full bg-secondary"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${percent}%` }}
            />
          </div>
          {!checking && (
            <Button variant="ghost" className="mt-4" onClick={() => abort.current()}>
              Cancel upload
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          start(e.dataTransfer.files[0]);
        }}
        className={cn(
          'grid min-h-56 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-input bg-card/60 p-8 text-center transition-colors hover:border-primary hover:bg-card',
          'has-[:focus-visible]:border-primary has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
          dragging && 'border-primary bg-card',
        )}
      >
        <div>
          <FileUp className="mx-auto size-10 text-primary" aria-hidden />
          <p className="mt-3 text-lg font-semibold">
            <span className="max-sm:hidden">Drop your PDF here or </span>
            <span className="text-primary underline underline-offset-4">choose a PDF</span>
          </p>
          <p className="mt-1 text-muted-foreground">
            PDF only, up to {limits.maxUploadMb} MB and {limits.maxPdfPages} pages.
          </p>
        </div>
        <input
          ref={input}
          id={inputId}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          onChange={(e) => {
            start(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      {state.error && (
        <p role="alert" className="mt-3 font-medium text-destructive">
          {state.error}
        </p>
      )}
    </div>
  );
}
