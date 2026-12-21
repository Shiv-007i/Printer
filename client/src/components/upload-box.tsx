import { FileUp, LoaderCircle } from 'lucide-react';
import { useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { useUploadPdf } from '@/hooks/use-upload-pdf';
import { cn } from '@/lib/utils';

/** Drop zone and file picker on the home screen. Opens the preview once the PDF is in. */
export function UploadBox({ addingToOrder = false }: { addingToOrder?: boolean }) {
  const navigate = useNavigate();
  const inputId = useId();
  const [dragging, setDragging] = useState(false);
  const { state, start, cancel, limits } = useUploadPdf((upload) => navigate(`/new/${upload.id}`));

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
            <Button variant="ghost" className="mt-4" onClick={cancel}>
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
            <span className="max-sm:hidden">
              {addingToOrder ? 'Drop another PDF here or ' : 'Drop your PDF here or '}
            </span>
            <span className="text-primary underline underline-offset-4">
              {addingToOrder ? 'add another PDF' : 'choose a PDF'}
            </span>
          </p>
          <p className="mt-1 text-muted-foreground">
            PDF only, up to {limits.maxUploadMb} MB and {limits.maxPdfPages} pages.
          </p>
        </div>
        <input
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
