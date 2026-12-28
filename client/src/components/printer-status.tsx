import type { ShopStatus } from '@campusprint/shared';
import { useQuery } from '@tanstack/react-query';
import { CircleCheck, CirclePause, CircleX, LoaderCircle, Timer } from 'lucide-react';
import { getShopStatus } from '@/api/auth';
import { cn } from '@/lib/utils';

type Printer = ShopStatus['printers'][number];

/** Live state of the shop's printers, which share one queue. */
export function PrinterStatus() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['shop-status'],
    queryFn: getShopStatus,
    refetchInterval: 2000,
  });

  if (isPending) {
    return (
      <div
        className="h-80 animate-pulse rounded-xl bg-secondary motion-reduce:animate-none"
        aria-hidden
      />
    );
  }
  if (isError || data.printers.length === 0) {
    return (
      <div role="status" className="rounded-xl bg-card p-5 text-muted-foreground">
        Printer status isn't available right now.
      </div>
    );
  }

  const { printers, queueLength } = data;
  return (
    <section
      aria-labelledby="printers-heading"
      className="self-start rounded-xl bg-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="printers-heading" className="text-lg font-bold">
          {printers.length === 1 ? 'Shop printer' : 'Shop printers'}
        </h2>
        <p className="text-muted-foreground">
          {!data.isOpen ? (
            'Shop closed'
          ) : (
            <>
              <span className="font-bold text-foreground">
                {queueLength === 0 ? 'No one' : queueLength}
              </span>{' '}
              {queueLength === 0
                ? 'in the queue'
                : queueLength === 1
                  ? 'job in the queue'
                  : 'jobs in the queue'}
            </>
          )}
        </p>
      </div>
      <p className="mt-1 text-muted-foreground">
        All black &amp; white, one side of each sheet. Your job goes to the first printer that's
        free.
      </p>

      <ul className="unroll mt-4 divide-y">
        {printers.map((p) => (
          <PrinterRow key={p.name} printer={p} shopOpen={data.isOpen} />
        ))}
      </ul>
    </section>
  );
}

function PrinterRow({ printer: p, shopOpen }: { printer: Printer; shopOpen: boolean }) {
  const state = !shopOpen
    ? { icon: CircleX, label: 'Closed', busy: false }
    : p.isPaused
      ? { icon: CirclePause, label: 'Closed', busy: false }
      : p.reloadSecondsLeft !== null
        ? { icon: Timer, label: `Loading paper · ${p.reloadSecondsLeft} s`, busy: false }
        : p.paperRemainingSheets === 0
          ? { icon: CircleX, label: 'Out of paper', busy: false }
          : p.isPrinting
            ? { icon: LoaderCircle, label: 'Printing', busy: true }
            : { icon: CircleCheck, label: 'Ready', busy: false };
  const paperPercent = Math.round((p.paperRemainingSheets / p.paperCapacitySheets) * 100);
  const paperLow = paperPercent <= 15;

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 py-4 last:pb-0">
      <div className="min-w-0">
        <p className="font-semibold">
          {p.name}
          <span className="font-normal text-muted-foreground"> · {p.bwPpm} pages/min</span>
        </p>
        <p className="text-sm text-muted-foreground">{p.model}</p>
      </div>
      <span
        className={cn(
          'flex items-center gap-1.5 self-start rounded-full px-3 py-1 text-sm font-semibold',
          state.busy ? 'bg-primary text-primary-foreground' : 'bg-secondary',
        )}
      >
        <state.icon
          className={cn(
            'size-4',
            state.busy ? 'animate-spin motion-reduce:animate-none' : 'text-primary',
          )}
          aria-hidden
        />
        {state.label}
      </span>
      <div className="col-span-2 flex items-center gap-3">
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary"
          role="meter"
          aria-label={`Paper in ${p.name}`}
          aria-valuemin={0}
          aria-valuemax={p.paperCapacitySheets}
          aria-valuenow={p.paperRemainingSheets}
          aria-valuetext={`${p.paperRemainingSheets} of ${p.paperCapacitySheets} sheets`}
        >
          <div
            className={cn('h-full rounded-full', paperLow ? 'bg-primary' : 'bg-foreground')}
            style={{ width: `${paperPercent}%` }}
          />
        </div>
        <span className="shrink-0 text-sm whitespace-nowrap tabular-nums text-muted-foreground">
          {p.paperRemainingSheets} / {p.paperCapacitySheets} sheets
        </span>
      </div>
    </li>
  );
}
