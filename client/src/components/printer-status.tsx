import { useQuery } from '@tanstack/react-query';
import { CircleCheck, CirclePause, CircleX } from 'lucide-react';
import { getShopStatus } from '@/api/auth';

/** Live state of the shop's one printer, as a small panel. */
export function PrinterStatus() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['shop-status'],
    queryFn: getShopStatus,
    refetchInterval: 15_000,
  });

  if (isPending) {
    return (
      <div
        className="h-40 animate-pulse rounded-xl bg-secondary motion-reduce:animate-none"
        aria-hidden
      />
    );
  }
  if (isError || !data.printer) {
    return (
      <div role="status" className="rounded-xl bg-card p-5 text-muted-foreground">
        Printer status isn't available right now.
      </div>
    );
  }

  const { printer } = data;
  const state = !data.isOpen
    ? { icon: CircleX, label: 'Shop closed' }
    : printer.isPaused
      ? { icon: CirclePause, label: 'Paused' }
      : { icon: CircleCheck, label: data.queueLength ? 'Printing' : 'Ready' };
  const paperPercent = Math.round(
    (printer.paperRemainingSheets / printer.paperCapacitySheets) * 100,
  );

  return (
    <section aria-labelledby="printer-heading" className="self-start rounded-xl bg-card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 id="printer-heading" className="text-lg font-bold">
          {printer.model}
        </h2>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-secondary px-3 py-1 font-semibold">
          <state.icon className="size-4 text-primary" aria-hidden />
          {state.label}
        </span>
      </div>
      <p className="mt-1 text-muted-foreground">
        Black &amp; white · single-sided · {printer.bwPpm} pages/min
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-4">
        <div>
          <dt className="text-sm text-muted-foreground">In the queue</dt>
          <dd className="text-2xl font-bold">
            {data.queueLength === 0
              ? 'Nobody'
              : `${data.queueLength} ${data.queueLength === 1 ? 'job' : 'jobs'}`}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Paper in tray</dt>
          <dd className="text-2xl font-bold">
            {printer.paperRemainingSheets}
            <span className="text-base font-medium text-muted-foreground">
              {' '}
              / {printer.paperCapacitySheets}
            </span>
          </dd>
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary"
            role="meter"
            aria-label="Paper in tray"
            aria-valuemin={0}
            aria-valuemax={printer.paperCapacitySheets}
            aria-valuenow={printer.paperRemainingSheets}
          >
            <div
              className="h-full rounded-full bg-foreground"
              style={{ width: `${paperPercent}%` }}
            />
          </div>
        </div>
      </dl>
    </section>
  );
}
