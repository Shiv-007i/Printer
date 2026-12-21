import { calculatePrice, parsePageRange } from '@campusprint/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronLeft, ChevronRight, EyeOff, FileWarning, Palette } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { getShopStatus } from '@/api/auth';
import { ApiRequestError } from '@/api/client';
import { getPricing, getUpload, uploadFileUrl } from '@/api/uploads';
import { PageShell } from '@/components/app-header';
import { PdfPage } from '@/components/pdf-page';
import { PrintSettings, type PageMode } from '@/components/print-settings';
import { PrintSummaryBar, PrintSummaryPanel, type SummaryValues } from '@/components/print-summary';
import { Button } from '@/components/ui/button';
import { useElementWidth } from '@/hooks/use-element-width';
import { usePdf } from '@/hooks/use-pdf';
import { cn } from '@/lib/utils';
import type { PDFDocumentProxy } from '@/lib/pdf';

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function NewPrintPage() {
  const { uploadId = '' } = useParams();
  const upload = useQuery({
    queryKey: ['upload', uploadId],
    queryFn: () => getUpload(uploadId),
    retry: false,
  });
  const usable =
    upload.data && (upload.data.upload.status === 'STAGED' || upload.data.upload.status === 'USED');
  const pdf = usePdf(usable ? uploadFileUrl(uploadId) : null);

  if (upload.isError) {
    const missing = upload.error instanceof ApiRequestError && upload.error.status === 404;
    return <Problem title={missing ? "We couldn't find that PDF" : "Couldn't load your PDF"} />;
  }
  if (upload.data && !usable) {
    return (
      <Problem
        title="This upload has expired"
        detail="Uploads are kept for an hour. Upload the PDF again."
      />
    );
  }
  if (pdf.status === 'error') return <Problem title="Couldn't open your PDF for preview" />;

  return (
    <PageShell>
      <main className="flex-1 pt-2 pb-36 lg:pb-16">
        <Link
          to="/"
          className="-ml-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Choose a different PDF
        </Link>
        {upload.data && pdf.status === 'ready' ? (
          <Editor
            pdf={pdf.pdf}
            name={upload.data.upload.originalFilename}
            pageCount={upload.data.upload.pageCount}
            sizeBytes={upload.data.upload.sizeBytes}
          />
        ) : (
          <div role="status" className="mt-6 grid gap-4">
            <div className="h-9 w-2/3 animate-pulse rounded-md bg-secondary motion-reduce:animate-none" />
            <div className="aspect-[1/1.41] w-full max-w-md animate-pulse rounded-md bg-secondary motion-reduce:animate-none" />
            <span className="sr-only">Opening your PDF</span>
          </div>
        )}
      </main>
    </PageShell>
  );
}

function Problem({ title, detail }: { title: string; detail?: string }) {
  return (
    <PageShell>
      <main className="flex-1 pt-10 pb-16">
        <div className="mx-auto max-w-md rounded-xl bg-card px-6 py-12 text-center">
          <FileWarning className="mx-auto size-10 text-muted-foreground" aria-hidden />
          <h1 className="mt-3 text-xl font-bold">{title}</h1>
          <p className="mt-1 text-muted-foreground">{detail ?? 'Go back and upload it again.'}</p>
          <Button asChild className="mt-6 h-11 px-5">
            <Link to="/">Upload a PDF</Link>
          </Button>
        </div>
      </main>
    </PageShell>
  );
}

interface EditorProps {
  pdf: PDFDocumentProxy;
  name: string;
  pageCount: number;
  sizeBytes: number;
}

function Editor({ pdf, name, pageCount, sizeBytes }: EditorProps) {
  const [copies, setCopies] = useState(1);
  const [pageMode, setPageMode] = useState<PageMode>('all');
  const [pageRange, setPageRange] = useState('');
  const [current, setCurrent] = useState(1);
  // Height ÷ width of the page on show, so landscape pages can be drawn wider.
  const [ratio, setRatio] = useState(841.89 / 595.28);
  useEffect(() => {
    let active = true;
    void pdf.getPage(current).then((page) => {
      const { width, height } = page.getViewport({ scale: 1 });
      if (active) setRatio(height / width);
    });
    return () => {
      active = false;
    };
  }, [pdf, current]);
  const [viewRef, viewWidth] = useElementWidth<HTMLDivElement>();

  const { data: shop } = useQuery({ queryKey: ['shop-status'], queryFn: getShopStatus });
  const { data: pricing } = useQuery({ queryKey: ['pricing'], queryFn: getPricing });
  const maxCopies = shop?.limits.maxCopies ?? 50;

  // The same parser the server uses, so the preview always matches what gets printed.
  // An empty "Choose pages" box still means every page, until something is typed.
  const parsed = useMemo(
    () => parsePageRange(pageMode === 'all' ? 'all' : pageRange, pageCount),
    [pageMode, pageRange, pageCount],
  );
  const selected = useMemo(() => new Set(parsed.ok ? parsed.pages : []), [parsed]);

  const summary: SummaryValues | null = parsed.ok
    ? (() => {
        const input = {
          selectedPages: parsed.pages.length,
          copies,
          colourMode: 'BW',
          sides: 'SINGLE',
        } as const;
        const price = pricing ? calculatePrice(input, pricing) : null;
        return {
          selectedPages: input.selectedPages,
          copies,
          sheets: price?.sheets ?? input.selectedPages * copies,
          amountPaise: price?.amountPaise ?? null,
        };
      })()
    : null;

  const rangeError = pageMode === 'custom' && !parsed.ok ? parsed.message : undefined;
  const isPrinted = (n: number) => selected.has(n);
  // Smaller on phones so the settings stay close; the thumbnails and arrows cover the rest.
  // Fit the page by height: short enough on phones that the settings stay close, and on wide
  // screens about one screen tall. Landscape pages come out wider for the same height.
  const maxHeight = window.innerWidth >= 1024 ? Math.max(480, window.innerHeight - 240) : 420;
  const pageWidth = Math.floor(Math.min(viewWidth, maxHeight / ratio));

  return (
    <>
      <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.02em] break-words sm:text-3xl">
        {name}
      </h1>
      <p className="mt-1 text-muted-foreground">
        {pageCount} {pageCount === 1 ? 'page' : 'pages'} · {formatSize(sizeBytes)}
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[7.5rem_minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
        {/* Thumbnails: a row under the page on phones, a column on the left on wide screens. */}
        <nav
          aria-label="Pages"
          className="order-2 -mx-5 flex gap-3 overflow-x-auto px-5 pb-2 lg:order-1 lg:mx-0 lg:max-h-[calc(100dvh-8rem)] lg:flex-col lg:overflow-x-visible lg:overflow-y-auto lg:px-1 lg:pt-1 lg:sticky lg:top-4"
        >
          {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setCurrent(n)}
              aria-current={n === current ? 'page' : undefined}
              aria-label={`Page ${n}${isPrinted(n) ? '' : ', not printed'}`}
              className={cn(
                'shrink-0 rounded-md p-1 text-center outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                n === current ? 'bg-primary/10 ring-2 ring-primary' : 'hover:bg-secondary',
              )}
            >
              <span className="relative block">
                <PdfPage
                  pdf={pdf}
                  pageNumber={n}
                  width={84}
                  greyscale
                  lazy
                  className={cn('rounded-sm shadow-sm', !isPrinted(n) && 'opacity-35')}
                />
                {!isPrinted(n) && (
                  <EyeOff
                    className="absolute top-1/2 left-1/2 size-5 -translate-1/2 text-foreground"
                    aria-hidden
                  />
                )}
              </span>
              <span
                className={cn(
                  'mt-1 block text-xs tabular-nums',
                  n === current ? 'font-bold' : 'text-muted-foreground',
                )}
              >
                {n}
              </span>
            </button>
          ))}
        </nav>

        {/* The selected page, as it will come out of the printer. */}
        <section aria-label={`Preview of page ${current}`} className="order-1 lg:order-2">
          <p className="mb-3 flex items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground">
            <Palette className="size-4" aria-hidden />
            Shown as it will print: black &amp; white
          </p>
          <div ref={viewRef} className="w-full">
            <div className="relative mx-auto" style={{ width: pageWidth || undefined }}>
              {pageWidth > 0 && (
                <PdfPage
                  key={current}
                  pdf={pdf}
                  pageNumber={current}
                  width={pageWidth}
                  greyscale
                  className={cn(
                    'rounded-sm shadow-[0_2px_4px_rgb(20_33_63/0.08),0_12px_32px_rgb(20_33_63/0.12)]',
                    !isPrinted(current) && 'opacity-35',
                  )}
                />
              )}
              {!isPrinted(current) && (
                <span className="absolute top-1/2 left-1/2 flex -translate-1/2 items-center gap-2 rounded-full bg-foreground px-4 py-2 font-semibold text-background">
                  <EyeOff className="size-4" aria-hidden />
                  Not printed
                </span>
              )}
            </div>
          </div>
          <div className="mt-4 flex items-center justify-center gap-4">
            <Button
              variant="outline"
              className="size-11 rounded-full"
              aria-label="Previous page"
              disabled={current <= 1}
              onClick={() => setCurrent(current - 1)}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <p className="min-w-28 text-center font-medium tabular-nums" aria-live="polite">
              Page {current} of {pageCount}
            </p>
            <Button
              variant="outline"
              className="size-11 rounded-full"
              aria-label="Next page"
              disabled={current >= pageCount}
              onClick={() => setCurrent(current + 1)}
            >
              <ChevronRight aria-hidden />
            </Button>
          </div>
        </section>

        <aside
          aria-label="Print settings"
          className="order-3 rounded-xl bg-card p-5 sm:p-6 lg:sticky lg:top-4"
        >
          <PrintSettings
            copies={copies}
            maxCopies={maxCopies}
            onCopiesChange={setCopies}
            pageMode={pageMode}
            onPageModeChange={setPageMode}
            pageRange={pageRange}
            onPageRangeChange={setPageRange}
            rangeError={rangeError}
            pageCount={pageCount}
          />
          <div className="mt-6 max-lg:hidden">
            <PrintSummaryPanel values={summary} />
          </div>
        </aside>
      </div>

      <PrintSummaryBar values={summary} className="lg:hidden" />
    </>
  );
}
