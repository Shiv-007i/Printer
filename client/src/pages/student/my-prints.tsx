import { formatRupees, type Job } from '@campusprint/shared';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Printer } from 'lucide-react';
import { Link } from 'react-router';
import { getJobs } from '@/api/orders';
import { PageShell } from '@/components/app-header';
import { RiseText } from '@/components/rise-text';
import { Button } from '@/components/ui/button';
import { formatTime, ordinal, plural } from '@/lib/format';
import { cn } from '@/lib/utils';

function status(job: Job): { label: string; tone: 'live' | 'ready' | 'done' } {
  switch (job.status) {
    case 'QUEUED':
      return {
        label: job.queuePosition ? `${ordinal(job.queuePosition)} in line` : 'In the queue',
        tone: 'live',
      };
    case 'PRINTING':
      return {
        label: job.reloadSecondsLeft
          ? 'Loading paper'
          : `Printing ${job.sheetsPrinted}/${job.totalSheets}`,
        tone: 'live',
      };
    case 'READY':
      return { label: 'Ready to collect', tone: 'ready' };
    case 'COLLECTED':
      return { label: 'Collected', tone: 'done' };
    default:
      return { label: 'On hold', tone: 'done' };
  }
}

export function MyPrintsPage() {
  const { data: jobs, isPending } = useQuery({
    queryKey: ['jobs'],
    queryFn: getJobs,
    refetchInterval: (q) =>
      q.state.data?.some((j) => ['QUEUED', 'PRINTING'].includes(j.status)) ? 2000 : false,
  });

  return (
    <PageShell>
      <main className="flex-1 pt-4 pb-16 lg:pt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-4xl font-extrabold tracking-[-0.03em]">
            <RiseText>My prints</RiseText>
          </h1>
          <Button asChild className="h-11 px-5">
            <Link to="/">New print</Link>
          </Button>
        </div>

        {isPending ? (
          <div className="mt-8 h-40 animate-pulse rounded-xl bg-secondary motion-reduce:animate-none" />
        ) : !jobs?.length ? (
          <div className="mt-8 rounded-xl bg-card px-6 py-14 text-center">
            <Printer className="mx-auto size-10 text-muted-foreground" aria-hidden />
            <p className="mt-3 text-lg font-semibold">No prints yet</p>
            <p className="mt-1 text-muted-foreground">Upload a PDF to place your first order.</p>
          </div>
        ) : (
          <ul className="unroll mt-8 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
            {jobs.map((job) => {
              const s = status(job);
              return (
                <li key={job.id}>
                  <Link
                    to={`/jobs/${job.id}`}
                    className="flex items-center gap-4 rounded-xl bg-card p-4 outline-none transition-colors hover:bg-card/70 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:p-5"
                  >
                    <div className="grid w-24 shrink-0 place-items-center rounded-lg bg-secondary py-2">
                      <span className="text-xs text-muted-foreground">Token</span>
                      <span className="font-extrabold tracking-tight">{job.pickupToken}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <span
                        className={cn(
                          'inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold',
                          s.tone === 'live' && 'bg-primary/10 text-primary',
                          s.tone === 'ready' && 'bg-primary text-primary-foreground',
                          s.tone === 'done' && 'bg-secondary text-muted-foreground',
                        )}
                      >
                        {s.label}
                      </span>
                      <p className="mt-1 truncate font-medium">
                        {job.files.map((f) => f.name).join(', ')}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {job.reference} · {formatTime(job.createdAt)} ·{' '}
                        {plural(job.totalSheets, 'sheet', 'sheets')} ·{' '}
                        {formatRupees(job.amountPaise)}
                      </p>
                    </div>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </PageShell>
  );
}
