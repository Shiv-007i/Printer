import { formatRupees, type Job } from '@campusprint/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CircleCheckBig,
  FileText,
  LoaderCircle,
  PackageCheck,
  Printer,
  Timer,
} from 'lucide-react';
import { Link, useParams } from 'react-router';
import { collectJob, getJob } from '@/api/orders';
import { PageShell } from '@/components/app-header';
import { DemoSpeed } from '@/components/demo-speed';
import { PickupSlip } from '@/components/pickup-slip';
import { Button } from '@/components/ui/button';
import { formatTime, formatWait, ordinal, plural } from '@/lib/format';
import { cn } from '@/lib/utils';

const STEP: Record<string, number> = { QUEUED: 1, PRINTING: 2, READY: 3, COLLECTED: 5 };

function slipLine(job: Job) {
  switch (job.status) {
    case 'QUEUED':
      return job.queuePosition ? `${ordinal(job.queuePosition)} in line` : 'In the queue';
    case 'PRINTING':
      return job.reloadSecondsLeft
        ? 'Paused: loading paper'
        : job.paperOut
          ? 'Paused: out of paper'
          : 'Printing now';
    case 'READY':
      return 'Ready to collect';
    case 'COLLECTED':
      return 'Collected';
    default:
      return 'On hold';
  }
}

export function JobPage() {
  const { jobId = '' } = useParams();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['job', jobId],
    queryFn: () => getJob(jobId),
    retry: false,
    // Live while it's moving; quiet once it's done.
    refetchInterval: (q) =>
      ['QUEUED', 'PRINTING'].includes(q.state.data?.status ?? '') ? 1000 : false,
  });
  const collect = useMutation({
    mutationFn: () => collectJob(jobId),
    onSuccess: (job) => {
      queryClient.setQueryData(['job', jobId], job);
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
  });

  if (query.isError) {
    return (
      <PageShell>
        <main className="flex-1 pt-10 pb-16">
          <div className="mx-auto max-w-md rounded-xl bg-card px-6 py-12 text-center">
            <h1 className="text-xl font-bold">We couldn't find that print</h1>
            <Button asChild className="mt-6 h-11 px-5">
              <Link to="/jobs">My prints</Link>
            </Button>
          </div>
        </main>
      </PageShell>
    );
  }
  const job = query.data;

  return (
    <PageShell>
      <main className="flex-1 pt-2 pb-16">
        <Link
          to="/jobs"
          className="-ml-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden />
          My prints
        </Link>
        {!job ? (
          <div className="mt-6 h-96 animate-pulse rounded-xl bg-secondary motion-reduce:animate-none" />
        ) : (
          <>
            <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl">
              Order {job.reference}
            </h1>
            <p className="mt-1 text-muted-foreground">
              Placed at {formatTime(job.createdAt)} · {formatRupees(job.amountPaise)} ·{' '}
              {plural(job.files.length, 'PDF', 'PDFs')}
            </p>

            <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start lg:gap-12">
              <div className="mx-auto w-full max-w-md lg:sticky lg:top-4">
                <PickupSlip
                  token={job.pickupToken}
                  position={slipLine(job)}
                  currentStep={STEP[job.status] ?? 1}
                  caption="Show this token at the counter to collect your print."
                />
              </div>

              <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
                <LivePanel job={job} />
                {job.status === 'READY' && (
                  <div className="rounded-xl border-2 border-primary bg-card p-5 sm:p-6">
                    <p className="flex items-center gap-2 text-lg font-bold">
                      <PackageCheck className="size-6 text-primary" aria-hidden />
                      Your print is ready at the counter
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      Show your token {job.pickupToken} at the counter, then mark it collected.
                    </p>
                    <Button
                      className="mt-4 h-12 w-full text-base sm:w-auto sm:px-8"
                      disabled={collect.isPending}
                      onClick={() => collect.mutate()}
                    >
                      {collect.isPending ? 'Saving…' : 'I have collected it'}
                    </Button>
                    {collect.error && (
                      <p role="alert" className="mt-2 text-sm font-medium text-destructive">
                        {collect.error.message}
                      </p>
                    )}
                  </div>
                )}
                <section aria-labelledby="files-heading" className="rounded-xl bg-card p-5 sm:p-6">
                  <h2 id="files-heading" className="font-bold">
                    In this order
                  </h2>
                  <ul className="mt-2 divide-y">
                    {job.files.map((f, i) => (
                      <li key={i} className="flex items-center gap-3 py-3">
                        <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                        <span className="min-w-0 flex-1 truncate">{f.name}</span>
                        <span className="shrink-0 text-sm text-muted-foreground">
                          {plural(f.pages, 'page', 'pages')} × {f.copies} ·{' '}
                          {plural(f.sheets, 'sheet', 'sheets')}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
                {(job.status === 'QUEUED' || job.status === 'PRINTING') && (
                  <DemoSpeed className="rounded-xl bg-card p-5 sm:p-6" />
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </PageShell>
  );
}

/** What's happening right now: waiting, printing, out of paper, done. */
function LivePanel({ job }: { job: Job }) {
  const percent = Math.round((job.sheetsPrinted / job.totalSheets) * 100);
  const reloading = job.reloadSecondsLeft !== null || job.paperOut !== null;
  const where = job.printer ?? job.requestedPrinter;

  let headline: string;
  let detail: string;
  const movedNote = job.moved
    ? `${job.moved.from.name} ${job.moved.reason === 'OUT_OF_PAPER' ? 'ran out of paper' : 'was closed'}, so your print moved to another printer. `
    : '';
  if (job.status === 'QUEUED') {
    headline =
      job.queuePosition === 1
        ? 'Next in line'
        : `Waiting · ${ordinal(job.queuePosition ?? 1)} in line`;
    detail =
      movedNote +
      (job.requestedPrinter
        ? `Waiting for ${job.requestedPrinter.name}, the printer you chose.`
        : 'It will go to the first printer that comes free.');
  } else if (job.status === 'PRINTING' && job.paperOut) {
    headline = 'Out of paper: waiting for the shop';
    detail =
      job.paperOut.moveInSeconds > 0
        ? `${job.printer?.name} ran out of paper and the shop has been alerted. If it isn't refilled in ${job.paperOut.moveInSeconds} s, your print moves to another printer.`
        : `${job.printer?.name} ran out of paper. Moving your print to another printer…`;
  } else if (job.status === 'PRINTING' && reloading) {
    headline = 'The shop is loading paper';
    detail = `${job.printer?.name} starts again in ${job.reloadSecondsLeft} s.`;
  } else if (job.status === 'PRINTING') {
    headline = `Printing sheet ${Math.min(job.sheetsPrinted + 1, job.totalSheets)} of ${job.totalSheets}`;
    detail = movedNote + `On ${job.printer?.name}, ${job.printer?.model}.`;
  } else if (job.status === 'READY') {
    headline = 'All printed';
    detail =
      job.parts.length > 1
        ? `Printed on ${job.parts
            .map((p) => `${p.printer.name} (${plural(p.sheets, 'sheet', 'sheets')})`)
            .reduce(
              (text, part, i, all) =>
                text + (i === 0 ? '' : i === all.length - 1 ? ' and ' : ', ') + part,
              '',
            )}. The shop puts it together for you.`
        : `${plural(job.totalSheets, 'sheet', 'sheets')} printed on ${job.printer?.name}${job.readyAt ? ` at ${formatTime(job.readyAt)}` : ''}.`;
  } else {
    headline = 'Collected';
    detail = job.collectedAt
      ? `You picked it up at ${formatTime(job.collectedAt)}. Thanks!`
      : 'Thanks!';
  }

  return (
    <section
      aria-labelledby="live-heading"
      className="rounded-xl bg-card p-5 sm:p-6"
      aria-live="polite"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'grid size-11 shrink-0 place-items-center rounded-full',
            reloading ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary',
          )}
        >
          {job.status === 'PRINTING' && !reloading ? (
            <LoaderCircle className="size-6 animate-spin motion-reduce:animate-none" aria-hidden />
          ) : job.status === 'READY' || job.status === 'COLLECTED' ? (
            <CircleCheckBig className="size-6" aria-hidden />
          ) : reloading ? (
            <Timer className="size-6" aria-hidden />
          ) : (
            <Printer className="size-6" aria-hidden />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="live-heading" className="text-xl font-bold">
            {headline}
          </h2>
          <p className="mt-0.5 text-muted-foreground">{detail}</p>
        </div>
      </div>

      <div className="mt-5">
        <div className="flex justify-between text-sm">
          <span className="font-medium tabular-nums">
            {job.sheetsPrinted} of {plural(job.totalSheets, 'sheet', 'sheets')}
          </span>
          {job.etaSeconds !== null && (
            <span className="text-muted-foreground">Ready in {formatWait(job.etaSeconds)}</span>
          )}
        </div>
        <div
          role="progressbar"
          aria-label="Sheets printed"
          aria-valuemin={0}
          aria-valuemax={job.totalSheets}
          aria-valuenow={job.sheetsPrinted}
          className="mt-2 h-3 overflow-hidden rounded-full bg-secondary"
        >
          <div
            className={cn(
              'h-full rounded-full transition-[width] duration-700',
              reloading ? 'bg-destructive' : 'bg-primary',
            )}
            style={{ width: `${percent}%` }}
          />
        </div>
        {reloading && (
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-destructive/15" aria-hidden>
            <div
              key={job.id}
              className="h-full animate-pulse rounded-full bg-destructive motion-reduce:animate-none"
            />
          </div>
        )}
      </div>

      {where && job.parts.length <= 1 && (
        <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">
          {job.requestedPrinter ? 'You chose' : 'Printer'}:{' '}
          <span className="font-medium text-foreground">{where.name}</span> · {where.model}
        </p>
      )}
    </section>
  );
}
