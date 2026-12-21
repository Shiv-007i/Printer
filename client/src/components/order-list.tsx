import { formatRupees, MAX_ORDER_FILES, type OrderPrice } from '@campusprint/shared';
import { FileText, LoaderCircle, Plus, X } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';
import { useUploadPdf } from '@/hooks/use-upload-pdf';
import type { BasketItem } from '@/lib/basket';
import { checkItem } from '@/lib/order';
import { cn } from '@/lib/utils';

interface OrderListProps {
  items: BasketItem[];
  currentId: string;
  price: OrderPrice | null;
  isFull: boolean;
  onRemove: (item: BasketItem) => void;
  onAdded: (upload: { id: string; originalFilename: string; pageCount: number }) => void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The PDFs in this order. Each has its own settings; tap one to see and change it. */
export function OrderList({ items, currentId, price, isFull, onRemove, onAdded }: OrderListProps) {
  return (
    <section aria-labelledby="order-heading">
      <h2 id="order-heading" className="font-semibold">
        Your order{' '}
        <span className="font-normal text-muted-foreground">
          · {plural(items.length, 'PDF', 'PDFs')}
        </span>
      </h2>
      <ul className="mt-2 grid gap-1">
        {items.map((item, index) => {
          const check = checkItem(item);
          const isCurrent = item.uploadId === currentId;
          const itemPrice = price?.items[index];
          return (
            <li
              key={item.uploadId}
              className={cn(
                'flex items-center gap-1 rounded-lg',
                isCurrent ? 'bg-primary/10 ring-1 ring-primary/40' : 'hover:bg-secondary',
              )}
            >
              <Link
                to={`/new/${item.uploadId}`}
                aria-current={isCurrent ? 'page' : undefined}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 pl-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <FileText
                  className={cn(
                    'size-5 shrink-0',
                    isCurrent ? 'text-primary' : 'text-muted-foreground',
                  )}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate', isCurrent && 'font-semibold')}>
                    {item.name}
                  </span>
                  <span
                    className={cn(
                      'block text-sm',
                      check.ok ? 'text-muted-foreground' : 'font-medium text-destructive',
                    )}
                  >
                    {check.ok
                      ? `${plural(check.pages.length, 'page', 'pages')} × ${plural(item.copies, 'copy', 'copies')}`
                      : 'Fix the pages'}
                  </span>
                </span>
                {check.ok && itemPrice && (
                  <span className="shrink-0 text-sm tabular-nums">
                    {formatRupees(itemPrice.subtotalPaise)}
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={() => onRemove(item)}
                aria-label={`Remove ${item.name} from the order`}
                className="grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      <AddAnotherPdf disabled={isFull} onAdded={onAdded} />
    </section>
  );
}

function AddAnotherPdf({
  disabled,
  onAdded,
}: {
  disabled: boolean;
  onAdded: OrderListProps['onAdded'];
}) {
  const inputId = useId();
  const { state, start, cancel } = useUploadPdf(onAdded);

  if (disabled) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">
        An order can hold up to {MAX_ORDER_FILES} PDFs.
      </p>
    );
  }
  if (state.kind === 'uploading') {
    const percent = Math.round(state.progress * 100);
    return (
      <div className="mt-3 rounded-lg border border-dashed p-3" aria-live="polite">
        <div className="flex items-center gap-2">
          <LoaderCircle
            className="size-4 shrink-0 animate-spin text-primary motion-reduce:animate-none"
            aria-hidden
          />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{state.name}</span>
          {percent < 100 && (
            <button
              type="button"
              onClick={cancel}
              className="text-sm font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              Cancel
            </button>
          )}
        </div>
        <div
          role="progressbar"
          aria-label="Upload progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width]"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {percent >= 100 ? 'Checking the PDF…' : `Uploading… ${percent}%`}
        </p>
      </div>
    );
  }
  return (
    <div className="mt-3">
      <label
        htmlFor={inputId}
        className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-input font-semibold text-primary transition-colors hover:border-primary hover:bg-primary/5 has-[:focus-visible]:border-primary has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50"
      >
        <Plus className="size-4" aria-hidden />
        Add another PDF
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
        <p role="alert" className="mt-2 text-sm font-medium text-destructive">
          {state.error}
        </p>
      )}
    </div>
  );
}
