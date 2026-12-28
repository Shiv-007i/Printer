import { MAX_ORDER_FILES } from '@campusprint/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronLeft, ChevronRight, EyeOff, FileWarning, Palette } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { getShopStatus } from '@/api/auth';
import { ApiRequestError } from '@/api/client';
import { getPricing, getUpload, uploadFileUrl } from '@/api/uploads';
import { PageShell } from '@/components/app-header';
import { PdfPage } from '@/components/pdf-page';
import { OrderList } from '@/components/order-list';
import { PrintSettings } from '@/components/print-settings';
import { PrintSummaryBar, PrintSummaryPanel } from '@/components/print-summary';
import { Button } from '@/components/ui/button';
import { useElementWidth } from '@/hooks/use-element-width';
import { useAuth } from '@/hooks/use-auth';
import { useCheckout } from '@/hooks/use-checkout';
import { usePdf } from '@/hooks/use-pdf';
import { useBasket, type BasketItem } from '@/lib/basket';
import { checkItem, summariseOrder } from '@/lib/order';
import { cn } from '@/lib/utils';
import type { PDFDocumentProxy } from '@/lib/pdf';

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function NewPrintPage() {
  const { uploadId = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const basket = useBasket(user?.id ?? '');
  const upload = useQuery({
    queryKey: ['upload', uploadId],
    queryFn: () => getUpload(uploadId),
    retry: false,
  });
  const info = upload.data?.upload;
  const usable = info && (info.status === 'STAGED' || info.status === 'USED');
  const item = basket.items.find((i) => i.uploadId === uploadId);
  const pdf = usePdf(usable && item ? uploadFileUrl(uploadId) : null);

  // A PDF joins the order the first time it's opened here. Only once: after it's removed it
  // must stay out, even while this page is still on screen.
  const { add } = basket;
  const joined = useRef<string | null>(null);
  useEffect(() => {
    if (usable && info && user && joined.current !== info.id) {
      joined.current = info.id;
      add({ uploadId: info.id, name: info.originalFilename, pageCount: info.pageCount });
    }
  }, [usable, info, user, add]);

  /** Takes a PDF out of the order and moves on to a neighbour, or home if it was the last. */
  function remove(target: BasketItem) {
    const index = basket.items.findIndex((i) => i.uploadId === target.uploadId);
    const rest = basket.items.filter((i) => i.uploadId !== target.uploadId);
    basket.remove(target.uploadId);
    if (target.uploadId !== uploadId) return;
    const next = rest[Math.min(index, rest.length - 1)];
    void navigate(next ? `/new/${next.uploadId}` : '/', { replace: true });
  }

  const removeButton = item
    ? { label: 'Remove it from the order', onClick: () => remove(item) }
    : undefined;
  if (upload.isError) {
    const missing = upload.error instanceof ApiRequestError && upload.error.status === 404;
    return (
      <Problem
        title={missing ? "We couldn't find that PDF" : "Couldn't load your PDF"}
        action={removeButton}
      />
    );
  }
  if (info && !usable) {
    return (
      <Problem
        title="This upload has expired"
        detail="Uploads are kept for an hour. Upload the PDF again."
        action={removeButton}
      />
    );
  }
  if (usable && !item && basket.isFull) {
    return (
      <Problem
        title={`Your order already has ${MAX_ORDER_FILES} PDFs`}
        detail="Confirm this order first, or remove a PDF from it to make room."
      />
    );
  }
  if (pdf.status === 'error')
    return (
      <Problem
        title="Couldn't show the preview"
        detail="Your PDF is still in your order. Reload the page to try again; if it keeps happening, remove it and upload it again."
        action={removeButton}
      />
    );

  return (
    <PageShell>
      <main className="flex-1 pt-2 pb-36 lg:pb-16">
        <Link
          to="/"
          className="-ml-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Home
        </Link>
        {info && item && pdf.status === 'ready' ? (
          <Editor
            key={uploadId}
            pdf={pdf.pdf}
            item={item}
            sizeBytes={info.sizeBytes}
            items={basket.items}
            isFull={basket.isFull}
            onChange={(change) => basket.update(uploadId, change)}
            onRemove={remove}
            onAdded={(added) => {
              basket.add({
                uploadId: added.id,
                name: added.originalFilename,
                pageCount: added.pageCount,
              });
              void navigate(`/new/${added.id}`);
            }}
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

function Problem({
  title,
  detail,
  action,
}: {
  title: string;
  detail?: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <PageShell>
      <main className="flex-1 pt-10 pb-16">
        <div className="mx-auto max-w-md rounded-xl bg-card px-6 py-12 text-center">
          <FileWarning className="mx-auto size-10 text-muted-foreground" aria-hidden />
          <h1 className="mt-3 text-xl font-bold">{title}</h1>
          <p className="mt-1 text-muted-foreground">{detail ?? 'Go back and upload it again.'}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {action && (
              <Button variant="outline" className="h-11 px-5" onClick={action.onClick}>
                {action.label}
              </Button>
            )}
            <Button asChild className="h-11 px-5">
              <Link to="/">Upload a PDF</Link>
            </Button>
          </div>
        </div>
      </main>
    </PageShell>
  );
}

interface EditorProps {
  pdf: PDFDocumentProxy;
  item: BasketItem;
  sizeBytes: number;
  items: BasketItem[];
  isFull: boolean;
  onChange: (change: Partial<Omit<BasketItem, 'uploadId'>>) => void;
  onRemove: (item: BasketItem) => void;
  onAdded: (upload: { id: string; originalFilename: string; pageCount: number }) => void;
}

function Editor({ pdf, item, sizeBytes, items, isFull, onChange, onRemove, onAdded }: EditorProps) {
  const { name, pageCount, copies, pageMode, pageRange } = item;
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
  const check = useMemo(() => checkItem(item), [item]);
  const selected = useMemo(() => new Set(check.ok ? check.pages : []), [check]);
  const summary = summariseOrder(items, pricing);
  const rangeError = pageMode === 'custom' && !check.ok ? check.message : undefined;
  const checkout = useCheckout(items);
  const go = {
    onContinue: () => checkout.mutate(),
    pending: checkout.isPending,
    error: checkout.error?.message ?? null,
  };
  const isPrinted = (n: number) => selected.has(n);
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

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[7.5rem_minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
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
          <OrderList
            items={items}
            currentId={item.uploadId}
            price={summary?.ok ? summary.price : null}
            isFull={isFull}
            onRemove={onRemove}
            onAdded={onAdded}
          />
          <div className="mt-6 border-t pt-5">
            {items.length > 1 && (
              <p className="mb-4 text-sm text-muted-foreground">
                Settings for <span className="font-medium break-all text-foreground">{name}</span>
              </p>
            )}
            <PrintSettings
              copies={copies}
              maxCopies={maxCopies}
              onCopiesChange={(copies) => onChange({ copies })}
              pageMode={pageMode}
              onPageModeChange={(pageMode) => onChange({ pageMode })}
              pageRange={pageRange}
              onPageRangeChange={(pageRange) => onChange({ pageRange })}
              rangeError={rangeError}
              pageCount={pageCount}
            />
          </div>
          <div className="mt-6 max-lg:hidden">
            <PrintSummaryPanel summary={summary} {...go} />
          </div>
        </aside>
      </div>

      <PrintSummaryBar summary={summary} className="lg:hidden" {...go} />
    </>
  );
}
