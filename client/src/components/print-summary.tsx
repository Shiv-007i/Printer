import { formatRupees } from '@campusprint/shared';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface SummaryValues {
  selectedPages: number;
  copies: number;
  sheets: number;
  amountPaise: number | null;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function SummaryText({ v }: { v: SummaryValues | null }) {
  if (!v) return <p className="font-medium text-destructive">Fix the pages first.</p>;
  return (
    <div>
      <p className="text-2xl font-extrabold tabular-nums">
        {v.amountPaise === null ? '…' : formatRupees(v.amountPaise)}
      </p>
      <p className="text-sm text-muted-foreground">
        {plural(v.selectedPages, 'page', 'pages')} × {plural(v.copies, 'copy', 'copies')} ·{' '}
        {plural(v.sheets, 'sheet', 'sheets')}
      </p>
    </div>
  );
}

const CONTINUE_NOTE = 'Confirming orders opens in the next update.';

/** In the settings panel on wide screens. */
export function PrintSummaryPanel({ values }: { values: SummaryValues | null }) {
  return (
    <div className="grid gap-4 border-t pt-5">
      <SummaryText v={values} />
      <Button className="h-12 text-base" disabled>
        Continue
      </Button>
      <p className="text-sm text-muted-foreground">{CONTINUE_NOTE}</p>
    </div>
  );
}

/** Pinned to the bottom of the screen on phones, so the price is always in view. */
export function PrintSummaryBar({
  values,
  className,
}: {
  values: SummaryValues | null;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgb(20_33_63/0.08)] backdrop-blur',
        className,
      )}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
        <SummaryText v={values} />
        <Button className="h-12 px-6 text-base" disabled aria-describedby="continue-note">
          Continue
        </Button>
      </div>
      <p id="continue-note" className="sr-only">
        {CONTINUE_NOTE}
      </p>
    </div>
  );
}
