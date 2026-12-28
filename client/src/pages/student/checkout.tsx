import { formatRupees, type Job, type PrinterOption } from '@campusprint/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, CircleCheckBig, Clock, FileText, Gauge, Printer, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { confirmQuote, getQuote } from '@/api/orders';
import { PageShell } from '@/components/app-header';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/hooks/use-auth';
import { useBasket } from '@/lib/basket';
import { formatTime, formatWait, plural } from '@/lib/format';

const clock = (seconds: number) => formatTime(new Date(Date.now() + seconds * 1000).toISOString());
import { cn } from '@/lib/utils';

/** Review: the server's price for the basket, a choice of printer, and Confirm order. */
export function CheckoutPage() {
  const { quoteId = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const basket = useBasket(user?.id ?? '');
  const [choice, setChoice] = useState('any');
  const [paid, setPaid] = useState<Job | null>(null);

  // Estimates move as the printers work, so keep them fresh.
  const quote = useQuery({
    queryKey: ['quote', quoteId],
    queryFn: () => getQuote(quoteId),
    refetchInterval: 3000,
    retry: false,
  });
  const confirm = useMutation({
    mutationFn: () => confirmQuote(quoteId, choice),
    onSuccess: (job) => {
      basket.clear();
      setPaid(job);
    },
  });

  if (quote.isError) {
    return (
      <PageShell>
        <main className="flex-1 pt-10 pb-16">
          <div className="mx-auto max-w-md rounded-xl bg-card px-6 py-12 text-center">
            <h1 className="text-xl font-bold">We couldn't find that order</h1>
            <Button asChild className="mt-6 h-11 px-5">
              <Link to="/">Back home</Link>
            </Button>
          </div>
        </main>
      </PageShell>
    );
  }
  const q = quote.data;
  // Already confirmed (e.g. opened again later): show the print instead.
  if (q?.jobId && !paid) return <Navigate to={`/jobs/${q.jobId}`} replace />;

  const selected = q?.options.find((o) => o.choice === choice);
  const confirmLabel = confirm.isPending
    ? 'Placing your order…'
    : `Confirm order · ${q ? formatRupees(q.amountPaise) : ''}`;

  return (
    <PageShell>
      <main className="flex-1 pt-2 pb-40 lg:pb-16">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="-ml-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to the preview
        </button>
        <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl">
          Review your order
        </h1>

        {!q ? (
          <div className="mt-8 h-80 animate-pulse rounded-xl bg-secondary motion-reduce:animate-none" />
        ) : (
          <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-10">
            <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
              <fieldset className="min-w-0">
                <legend className="text-lg font-bold">Where should it print?</legend>
                <p className="mt-1 text-muted-foreground">
                  Times are estimates and update as the printers work.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {q.options.map((o) => (
                    <PrinterChoice
                      key={o.choice}
                      option={o}
                      checked={choice === o.choice}
                      onChange={() => setChoice(o.choice)}
                    />
                  ))}
                </div>
              </fieldset>

              <section aria-labelledby="items-heading">
                <h2 id="items-heading" className="text-lg font-bold">
                  In this order · {plural(q.items.length, 'PDF', 'PDFs')}
                </h2>
                <ul className="mt-3 divide-y rounded-xl bg-card px-5">
                  {q.items.map((i) => (
                    <li key={i.uploadId} className="flex items-center gap-4 py-4">
                      <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{i.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {i.pages.length === i.pageCount
                            ? `All ${plural(i.pageCount, 'page', 'pages')}`
                            : `Pages ${compactPages(i.pages)}`}{' '}
                          × {plural(i.copies, 'copy', 'copies')} ·{' '}
                          {plural(i.sheets, 'sheet', 'sheets')}
                        </p>
                      </div>
                      <p className="shrink-0">{formatRupees(i.subtotalPaise)}</p>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-sm text-muted-foreground">
                  Black &amp; white, one side of each sheet. Prices were checked by the shop just
                  now.
                </p>
              </section>
            </div>

            {/* Total and confirm: a side card on laptops, pinned to the bottom on phones. */}
            <aside
              aria-label="Total"
              className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgb(20_33_63/0.08)] backdrop-blur lg:sticky lg:top-4 lg:inset-auto lg:rounded-xl lg:border-0 lg:p-6 lg:shadow-none"
            >
              <div className="mx-auto grid max-w-6xl gap-3 lg:gap-4">
                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-semibold">Total</p>
                  <p className="text-3xl font-extrabold">{formatRupees(q.amountPaise)}</p>
                </div>
                <dl className="grid gap-1 text-sm text-muted-foreground max-lg:hidden">
                  <div className="flex justify-between">
                    <dt>{plural(q.sheets, 'sheet', 'sheets')}</dt>
                    <dd>{formatRupees(q.subtotalPaise)}</dd>
                  </div>
                  {q.amountPaise > q.subtotalPaise && (
                    <div className="flex justify-between">
                      <dt>Minimum charge</dt>
                      <dd>{formatRupees(q.minimumChargePaise)}</dd>
                    </div>
                  )}
                  {selected && (
                    <div className="mt-2 flex justify-between border-t pt-3 text-foreground">
                      <dt>Ready by</dt>
                      <dd className="font-semibold">
                        {selected.etaSeconds < 0
                          ? 'when a printer is free'
                          : clock(selected.etaSeconds)}
                      </dd>
                    </div>
                  )}
                </dl>
                <Button
                  className="h-12 text-base"
                  disabled={confirm.isPending}
                  onClick={() => confirm.mutate()}
                >
                  {confirmLabel}
                </Button>
                {confirm.error && (
                  <p role="alert" className="text-sm font-medium text-destructive">
                    {confirm.error.message}
                  </p>
                )}
                <p className="text-center text-xs text-muted-foreground">
                  Demo: no real payment is taken.
                </p>
              </div>
            </aside>
          </div>
        )}
      </main>

      <PaymentDone
        job={paid}
        onClose={() => paid && navigate(`/jobs/${paid.id}`, { replace: true })}
      />
    </PageShell>
  );
}

function PrinterChoice({
  option: o,
  checked,
  onChange,
}: {
  option: PrinterOption;
  checked: boolean;
  onChange: () => void;
}) {
  const any = o.printer === null;
  return (
    <label
      className={cn(
        'relative flex cursor-pointer gap-3 rounded-xl border-2 bg-card p-4 transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60',
        checked ? 'border-primary' : 'border-transparent hover:border-input',
        any && 'sm:col-span-2',
      )}
    >
      <input
        type="radio"
        name="printer"
        value={o.choice}
        checked={checked}
        onChange={onChange}
        disabled={o.isPaused}
        className="sr-only"
      />
      <span
        aria-hidden
        className={cn(
          'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2',
          checked ? 'border-primary' : 'border-input',
        )}
      >
        {checked && <span className="size-2.5 rounded-full bg-primary" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 font-semibold">
          {any ? (
            <>
              <Zap className="size-4 text-primary" aria-hidden />
              First free printer
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                Fastest
              </span>
            </>
          ) : (
            <>
              <Printer className="size-4 text-muted-foreground" aria-hidden />
              {o.printer!.name}
            </>
          )}
        </span>
        <span className="block text-sm text-muted-foreground">
          {any
            ? 'Goes to whichever printer can start it soonest.'
            : `${o.printer!.model} · ${o.bwPpm} pages/min`}
        </span>
        {o.isPaused ? (
          <span className="mt-2 block text-sm font-semibold text-destructive">
            Closed by the shop right now
          </span>
        ) : (
          <span className="mt-2 grid gap-1 text-sm">
            {o.freeInSeconds !== null && (
              <span className="flex items-center gap-1.5">
                <Clock className="size-4 text-muted-foreground" aria-hidden />
                {o.isOutOfPaper ? (
                  <span className="font-medium text-destructive">
                    Out of paper: the shop is refilling it
                  </span>
                ) : o.freeInSeconds === 0 ? (
                  <span className="font-medium">Free now</span>
                ) : (
                  <span>
                    Busy · free in{' '}
                    <span className="font-semibold">{formatWait(o.freeInSeconds)}</span>
                    {o.jobsAhead > 0 && (
                      <span className="text-muted-foreground">
                        {' '}
                        · {plural(o.jobsAhead, 'job', 'jobs')} ahead
                      </span>
                    )}
                  </span>
                )}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Gauge className="size-4 text-muted-foreground" aria-hidden />
              {o.etaSeconds < 0 ? (
                <span className="text-muted-foreground">No estimate right now</span>
              ) : (
                <span>
                  Ready by <span className="font-semibold">{clock(o.etaSeconds)}</span>
                  <span className="text-muted-foreground"> ({formatWait(o.etaSeconds)})</span>
                </span>
              )}
            </span>
          </span>
        )}
      </span>
    </label>
  );
}

/** The demo stands in for payment with this pop-up; the server never sees a payment. */
function PaymentDone({ job, onClose }: { job: Job | null; onClose: () => void }) {
  return (
    <Dialog open={job !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md" showCloseButton={false}>
        <div className="grid place-items-center pt-2 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-primary/10 animate-in zoom-in-50 duration-300">
            <CircleCheckBig className="size-9 text-primary" aria-hidden />
          </span>
          <DialogTitle className="mt-4 text-2xl font-extrabold">Payment done</DialogTitle>
          <DialogDescription className="mt-1 text-base">
            {job && formatRupees(job.amountPaise)} paid. Your order is in the queue.
          </DialogDescription>
          {job && (
            <div className="mt-5 w-full rounded-xl bg-secondary px-4 py-4">
              <p className="text-sm text-muted-foreground">Your pickup token</p>
              <p className="text-4xl font-extrabold tracking-tight">{job.pickupToken}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Show it at the counter to collect your print.
              </p>
            </div>
          )}
          <p className="mt-4 text-xs text-muted-foreground">Demo payment: no money was taken.</p>
        </div>
        <DialogFooter>
          <Button className="h-12 w-full text-base" onClick={onClose}>
            Track my print
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** [1,2,3,5,7,8] → "1–3, 5, 7–8". */
function compactPages(pages: number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    let j = i;
    while (j + 1 < pages.length && pages[j + 1] === pages[j]! + 1) j++;
    parts.push(j > i ? `${pages[i]}–${pages[j]}` : `${pages[i]}`);
    i = j;
  }
  return parts.join(', ');
}
