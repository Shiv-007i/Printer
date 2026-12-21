import { DEMO_SPEEDS, type BoardJob, type BoardPrinter } from '@campusprint/shared';
import {
  CircleAlert,
  ExternalLink,
  LogOut,
  PackageCheck,
  Power,
  Printer,
  RefreshCw,
  Timer,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatTime, plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useBoard, useBoardAction, useOperator, useOperatorLogout } from './api';

/**
 * The student site that shares this board's printers and queue. The app runs as matching pairs
 * (dev 5173 + 5174, Docker 8080 + 8081), each pair with its own database, so name the right one.
 */
const STUDENT_PORT: Record<string, string> = { '5174': '5173', '8081': '8080' };
function studentSite() {
  const port = STUDENT_PORT[window.location.port];
  return port ? `${window.location.protocol}//${window.location.hostname}:${port}` : null;
}

const SPEED_LABELS: Record<number, string> = { 1: 'Real time', 5: '5×', 20: '20×' };

export function BoardPage() {
  const { user } = useOperator();
  const logout = useOperatorLogout();
  const { data: board, isError } = useBoard();
  const act = useBoardAction();
  const studentUrl = studentSite();
  const empty = board?.printers.filter((p) => p.isOutOfPaper) ?? [];

  return (
    <div className="min-h-dvh">
      <header className="bg-foreground text-background">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 sm:px-8">
          <span className="flex items-center gap-2.5 text-xl font-bold tracking-tight">
            <img src="/favicon.svg" alt="" className="size-8" />
            CampusPrint
            <span className="rounded-md bg-background/10 px-2 py-0.5 text-sm font-semibold">
              Shop counter
            </span>
          </span>
          {board && (
            <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
              <button
                type="button"
                aria-pressed={board.shopOpen}
                onClick={() => act.mutate({ kind: 'shop', isOpen: !board.shopOpen })}
                className={cn(
                  'flex h-10 items-center gap-2 rounded-lg px-3 font-semibold focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:outline-none',
                  board.shopOpen
                    ? 'bg-background/10 hover:bg-background/20'
                    : 'bg-primary text-primary-foreground',
                )}
              >
                <span
                  className={cn(
                    'size-2.5 rounded-full',
                    board.shopOpen ? 'bg-emerald-400' : 'bg-background',
                  )}
                  aria-hidden
                />
                {board.shopOpen ? 'Shop open' : 'Shop closed'}
              </button>
              <fieldset className="flex items-center gap-2">
                <legend className="sr-only">Demo speed</legend>
                <span className="text-sm text-background/70" aria-hidden>
                  Demo speed
                </span>
                <div className="flex rounded-lg bg-background/10 p-1">
                  {DEMO_SPEEDS.map((s) => (
                    <label
                      key={s}
                      className={cn(
                        'cursor-pointer rounded-md px-2.5 py-1 text-sm font-medium has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/60',
                        board.demoSpeed === s
                          ? 'bg-background text-foreground'
                          : 'text-background/80',
                      )}
                    >
                      <input
                        type="radio"
                        name="speed"
                        className="sr-only"
                        checked={board.demoSpeed === s}
                        onChange={() => act.mutate({ kind: 'speed', speed: s })}
                      />
                      {SPEED_LABELS[s]}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          )}
          <div className="flex items-center gap-2 max-sm:ml-auto">
            {studentUrl && (
              <a
                href={studentUrl}
                target="_blank"
                rel="noreferrer"
                className="flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm text-background/80 hover:bg-background/10 hover:text-background focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:outline-none"
              >
                Student site
                <span className="font-semibold text-background max-sm:hidden">
                  {studentUrl.replace(/^https?:\/\//, '')}
                </span>
                <ExternalLink className="size-4" aria-hidden />
              </a>
            )}
            <span className="text-sm text-background/80 max-md:hidden">{user?.name}</span>
            <Button
              variant="ghost"
              className="h-10 px-3 text-background hover:bg-background/10 hover:text-background"
              onClick={() => logout.mutate()}
              aria-label="Sign out"
            >
              <LogOut aria-hidden />
              <span className="max-sm:sr-only">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 pt-6 pb-16 sm:px-8">
        {isError && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-destructive/10 px-4 py-3 font-medium text-destructive"
          >
            Lost connection to the shop. Retrying…
          </p>
        )}
        {act.error && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-destructive/10 px-4 py-3 font-medium text-destructive"
          >
            {act.error.message}
          </p>
        )}

        {/* The one loud thing on the page: a printer standing idle for want of paper. */}
        <div aria-live="assertive">
          {empty.map((p) => (
            <div
              key={p.code}
              className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-destructive px-5 py-4 text-white animate-alarm motion-reduce:animate-none"
            >
              <CircleAlert className="size-7 shrink-0" aria-hidden />
              <p className="min-w-[13rem] flex-1 text-lg">
                <span className="font-bold">{p.name} is out of paper.</span>{' '}
                {p.job || p.waitingForIt
                  ? p.moveInSeconds
                    ? `Refill it now: its work moves to another printer in ${p.moveInSeconds} s.`
                    : 'Its work has moved to the other printers. Refill it to use it again.'
                  : 'Refill it before the next order.'}
              </p>
              <Button
                className="h-11 bg-white px-5 text-base text-destructive hover:bg-white/90 max-sm:w-full"
                onClick={() => act.mutate({ kind: 'refill', code: p.code })}
              >
                <RefreshCw aria-hidden /> Refill {p.name}
              </Button>
            </div>
          ))}
        </div>

        {!board ? (
          <div className="grid gap-4 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-xl bg-secondary motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : (
          <>
            <section aria-labelledby="printers-heading">
              <h1 id="printers-heading" className="sr-only">
                Printers
              </h1>
              <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">
                {board.printers.map((p) => (
                  <PrinterCard
                    key={p.code}
                    printer={p}
                    busy={act.isPending}
                    onAction={(kind) => act.mutate({ kind, code: p.code })}
                  />
                ))}
              </div>
            </section>

            <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <QueueTable jobs={board.queue} />
              <ReadyList jobs={board.ready} />
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function PrinterCard({
  printer: p,
  busy,
  onAction,
}: {
  printer: BoardPrinter;
  busy: boolean;
  onAction: (kind: 'refill' | 'open' | 'close') => void;
}) {
  const percent = Math.round((p.paperRemaining / p.paperCapacity) * 100);
  const refilling = p.refillSecondsLeft !== null;
  const full = p.paperRemaining === p.paperCapacity;

  let state: { label: string; tone: 'idle' | 'busy' | 'warn' | 'off' };
  if (!p.isOpen) state = { label: 'Closed', tone: 'off' };
  else if (refilling) state = { label: `Loading paper · ${p.refillSecondsLeft} s`, tone: 'busy' };
  else if (p.isOutOfPaper) state = { label: 'Out of paper', tone: 'warn' };
  else if (p.job) state = { label: 'Printing', tone: 'busy' };
  else state = { label: 'Ready', tone: 'idle' };

  return (
    <article
      aria-labelledby={`${p.code}-name`}
      className={cn(
        'flex flex-col rounded-xl border-2 bg-card p-5',
        p.isOutOfPaper ? 'border-destructive' : 'border-transparent',
        !p.isOpen && 'bg-card/60',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`${p.code}-name`} className="flex items-center gap-2 text-xl font-bold">
            <Printer className="size-5 text-muted-foreground" aria-hidden />
            {p.name}
          </h2>
          <p className="truncate text-sm text-muted-foreground">
            {p.model} · {p.bwPpm} pages/min
          </p>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full px-2.5 py-1 text-sm font-semibold',
            state.tone === 'idle' && 'bg-secondary',
            state.tone === 'busy' && 'bg-primary/10 text-primary',
            state.tone === 'warn' && 'bg-destructive text-white',
            state.tone === 'off' && 'bg-foreground text-background',
          )}
        >
          {state.label}
        </span>
      </div>

      {/* Paper tray */}
      <div className="mt-5">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-medium text-muted-foreground">Paper</span>
          <span className={cn('text-2xl font-extrabold', p.isLowPaper && 'text-destructive')}>
            {p.paperRemaining}
            <span className="text-base font-semibold text-muted-foreground">
              {' '}
              / {p.paperCapacity} sheets
            </span>
          </span>
        </div>
        <div
          role="meter"
          aria-label={`Paper in ${p.name}`}
          aria-valuemin={0}
          aria-valuemax={p.paperCapacity}
          aria-valuenow={p.paperRemaining}
          className="mt-2 h-4 overflow-hidden rounded-md bg-secondary"
        >
          <div
            className={cn(
              'h-full transition-[width] duration-500',
              refilling
                ? 'animate-pulse bg-primary motion-reduce:animate-none'
                : p.isLowPaper
                  ? 'bg-destructive'
                  : 'bg-foreground',
            )}
            style={{ width: `${refilling ? 100 : percent}%` }}
          />
        </div>
        {p.isLowPaper && !p.isOutOfPaper && !refilling && (
          <p className="mt-2 text-sm font-semibold text-destructive">Paper is running low.</p>
        )}
      </div>

      {/* What it's doing */}
      <div className="mt-5 min-h-16 flex-1 border-t pt-4">
        {p.job ? (
          <>
            <p className="font-semibold">
              {p.job.reference} · {p.job.studentName}
            </p>
            <p className="text-sm text-muted-foreground">
              Sheet {Math.min(p.job.sheetsPrinted + 1, p.job.totalSheets)} of {p.job.totalSheets}
              {p.job.wasMoved && ' · moved here from another printer'}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-700"
                style={{ width: `${(p.job.sheetsPrinted / p.job.totalSheets) * 100}%` }}
              />
            </div>
          </>
        ) : (
          <p className="text-muted-foreground">
            {p.isOpen ? 'No job right now.' : 'Takes no jobs while closed.'}
          </p>
        )}
        {p.waitingForIt > 0 && (
          <p className="mt-2 text-sm text-muted-foreground">
            {plural(p.waitingForIt, 'order', 'orders')} waiting for this printer
          </p>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button
          variant={p.isLowPaper ? 'default' : 'outline'}
          className="h-11"
          disabled={busy || full || refilling}
          onClick={() => onAction('refill')}
        >
          {refilling ? <Timer aria-hidden /> : <RefreshCw aria-hidden />}
          {refilling ? `${p.refillSecondsLeft} s` : full ? 'Tray full' : 'Refill'}
        </Button>
        <Button
          variant="outline"
          className="h-11"
          disabled={busy}
          onClick={() => onAction(p.isOpen ? 'close' : 'open')}
        >
          <Power aria-hidden />
          {p.isOpen ? 'Close' : 'Open'}
        </Button>
      </div>
    </article>
  );
}

function QueueTable({ jobs }: { jobs: BoardJob[] }) {
  return (
    <section aria-labelledby="queue-heading">
      <h2 id="queue-heading" className="text-lg font-bold">
        Queue <span className="font-medium text-muted-foreground">· {jobs.length}</span>
      </h2>
      {jobs.length === 0 ? (
        <p className="mt-3 rounded-xl bg-card px-5 py-8 text-center text-muted-foreground">
          No orders waiting.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-xl bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Order
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Student
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Sheets
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Printer
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td className="px-4 py-3 font-semibold whitespace-nowrap">{j.reference}</td>
                  <td className="px-4 py-3">
                    <span className="block whitespace-nowrap">{j.studentName}</span>
                    <span className="text-muted-foreground">{j.rollNumber}</span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {j.status === 'PRINTING' || j.sheetsPrinted > 0
                      ? `${j.sheetsPrinted} / ${j.totalSheets}`
                      : j.totalSheets}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {j.printer ??
                      (j.requestedPrinter ? `Wants ${j.requestedPrinter}` : 'First free')}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 font-semibold',
                        j.status === 'PRINTING' ? 'bg-primary/10 text-primary' : 'bg-secondary',
                      )}
                    >
                      {j.status === 'PRINTING'
                        ? 'Printing'
                        : j.wasMoved
                          ? 'Moved, waiting'
                          : 'Waiting'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ReadyList({ jobs }: { jobs: BoardJob[] }) {
  return (
    <section aria-labelledby="ready-heading">
      <h2 id="ready-heading" className="text-lg font-bold">
        Ready at the counter{' '}
        <span className="font-medium text-muted-foreground">· {jobs.length}</span>
      </h2>
      {jobs.length === 0 ? (
        <p className="mt-3 rounded-xl bg-card px-5 py-8 text-center text-muted-foreground">
          Nothing waiting to be collected.
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2">
          {jobs.map((j) => (
            <li key={j.id} className="flex items-center gap-4 rounded-xl bg-card px-4 py-3">
              <div className="grid w-24 shrink-0 place-items-center rounded-lg bg-secondary py-1.5">
                <span className="text-xs text-muted-foreground">Token</span>
                <span className="font-extrabold tracking-tight">{j.pickupToken}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {j.studentName}{' '}
                  <span className="font-normal text-muted-foreground">· {j.reference}</span>
                </p>
                <p className="text-sm text-muted-foreground">
                  {j.parts.map((part) => `${part.sheets} on ${part.printer.name}`).join(' + ')}
                  {j.readyAt && ` · ready ${formatTime(j.readyAt)}`}
                </p>
              </div>
              <PackageCheck className="size-5 shrink-0 text-primary" aria-hidden />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
