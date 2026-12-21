/**
 * Estimates when each job will be ready by playing the queue forward: each job goes to the
 * printer (it asked for, or any) that comes free first, the faster one on a tie. Printing takes
 * 60 / ppm seconds a sheet, and an empty tray costs a reload. All times are real-life seconds;
 * divide by the demo speed for what the student will see.
 */

export interface SimPrinter {
  id: string;
  bwPpm: number;
  paperRemaining: number;
  paperCapacity: number;
  reloadSeconds: number;
  /** Seconds of reload still to go, or 0. */
  reloadingFor: number;
  /** Sheets still to print of the job it's on, or 0 when free. */
  busySheets: number;
  isPaused: boolean;
}

export interface SimJob {
  id: string;
  sheets: number;
  requestedPrinterId: string | null;
}

export interface Estimate {
  printerId: string;
  startSeconds: number;
  readySeconds: number;
}

/** Seconds to print `sheets` from a printer's paper state, and the paper left afterwards. */
export function printTime(
  sheets: number,
  p: Pick<SimPrinter, 'bwPpm' | 'paperRemaining' | 'paperCapacity' | 'reloadSeconds'>,
  reloadingFor = 0,
): { seconds: number; paperAfter: number } {
  let seconds = reloadingFor;
  let paper = reloadingFor > 0 ? p.paperCapacity : p.paperRemaining;
  let left = sheets;
  while (left > 0) {
    if (paper === 0) {
      seconds += p.reloadSeconds;
      paper = p.paperCapacity;
    }
    const take = Math.min(left, paper);
    seconds += (take * 60) / p.bwPpm;
    left -= take;
    paper -= take;
  }
  return { seconds, paperAfter: paper };
}

export function estimateQueue(printers: SimPrinter[], queue: SimJob[]): Map<string, Estimate> {
  // When each printer is next free, and its paper at that point.
  const state = printers.map((p) => {
    const current = printTime(p.busySheets, p, p.reloadingFor);
    return { p, freeAt: current.seconds, paper: current.paperAfter };
  });
  const result = new Map<string, Estimate>();
  for (const job of queue) {
    const options = state.filter(
      (s) =>
        !s.p.isPaused && (job.requestedPrinterId === null || s.p.id === job.requestedPrinterId),
    );
    const best = options.sort((a, b) => a.freeAt - b.freeAt || b.p.bwPpm - a.p.bwPpm)[0];
    if (!best) continue; // its printer is paused: no estimate
    const run = printTime(job.sheets, { ...best.p, paperRemaining: best.paper });
    result.set(job.id, {
      printerId: best.p.id,
      startSeconds: best.freeAt,
      readySeconds: best.freeAt + run.seconds,
    });
    best.freeAt += run.seconds;
    best.paper = run.paperAfter;
  }
  return result;
}
