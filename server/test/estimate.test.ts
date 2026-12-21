import { describe, expect, it } from 'vitest';
import { estimateQueue, printTime, type SimPrinter } from '../src/modules/printing/estimate.js';

const printer = (id: string, bwPpm: number, extra: Partial<SimPrinter> = {}): SimPrinter => ({
  id,
  bwPpm,
  paperRemaining: 20,
  paperCapacity: 20,
  reloadSeconds: 8,
  reloadingFor: 0,
  busySheets: 0,
  isPaused: false,
  ...extra,
});

describe('printTime', () => {
  it('takes 60 / ppm seconds a sheet', () => {
    expect(printTime(10, printer('hp', 20))).toEqual({ seconds: 30, paperAfter: 10 });
  });

  it('adds an 8 s reload each time the tray runs dry part-way', () => {
    // 20 sheets, reload, 20 sheets, reload, 5 sheets.
    const t = printTime(45, printer('hp', 20));
    expect(t.seconds).toBe(45 * 3 + 2 * 8);
    expect(t.paperAfter).toBe(15);
  });

  it('starts with a reload when the tray is already empty', () => {
    expect(printTime(1, printer('hp', 20, { paperRemaining: 0 })).seconds).toBe(8 + 3);
  });

  it('counts a reload already under way', () => {
    expect(printTime(1, printer('hp', 20, { paperRemaining: 0 }), 5).seconds).toBe(5 + 3);
  });
});

describe('estimateQueue', () => {
  const hp = printer('hp', 20);
  const brother = printer('brother', 30, { paperRemaining: 25, paperCapacity: 25 });

  it('gives a free-for-all job to the fastest free printer', () => {
    const e = estimateQueue([hp, brother], [{ id: 'a', sheets: 3, requestedPrinterId: null }]);
    expect(e.get('a')).toEqual({ printerId: 'brother', startSeconds: 0, readySeconds: 6 });
  });

  it('spreads waiting jobs over the printers in queue order', () => {
    const e = estimateQueue(
      [hp, brother],
      [
        { id: 'a', sheets: 10, requestedPrinterId: null },
        { id: 'b', sheets: 10, requestedPrinterId: null },
      ],
    );
    expect(e.get('a')?.printerId).toBe('brother');
    expect(e.get('b')?.printerId).toBe('hp');
  });

  it('waits for the printer a student asked for, even if another is free', () => {
    const busyHp = printer('hp', 20, { busySheets: 10 });
    const e = estimateQueue([busyHp, brother], [{ id: 'a', sheets: 2, requestedPrinterId: 'hp' }]);
    expect(e.get('a')).toEqual({ printerId: 'hp', startSeconds: 30, readySeconds: 36 });
  });

  it('gives no estimate when the chosen printer is paused', () => {
    const e = estimateQueue(
      [printer('hp', 20, { isPaused: true })],
      [{ id: 'a', sheets: 1, requestedPrinterId: 'hp' }],
    );
    expect(e.has('a')).toBe(false);
  });
});
