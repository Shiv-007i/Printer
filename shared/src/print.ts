/**
 * Print rules shared by the browser (live preview and estimate) and the server (the real quote),
 * so both always agree. Money is integer paise throughout.
 */

export type ColourMode = 'BW' | 'COLOUR';
export type Sides = 'SINGLE' | 'DOUBLE';
export type PricingBasis = 'PER_SIDE' | 'PER_SHEET';

export type PageRangeResult = { ok: true; pages: number[] } | { ok: false; message: string };

export const PAGE_RANGE_MAX_LENGTH = 200;

/**
 * Parses a simple page range such as "1-3,5" into 1-based page numbers, in the order written.
 * Empty or "all" means every page. Rejects out-of-range, backwards and repeated pages.
 */
export function parsePageRange(input: string, pageCount: number): PageRangeResult {
  const text = input.trim();
  if (text === '' || text.toLowerCase() === 'all') {
    return { ok: true, pages: Array.from({ length: pageCount }, (_, i) => i + 1) };
  }
  if (text.length > PAGE_RANGE_MAX_LENGTH) {
    return { ok: false, message: 'That page range is too long.' };
  }

  const pages: number[] = [];
  const seen = new Set<number>();
  const outOfRange = () => ({
    ok: false as const,
    message: `This PDF has ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}. Use page numbers from 1 to ${pageCount}.`,
  });

  for (const raw of text.split(',')) {
    const part = raw.trim();
    if (part === '') return { ok: false, message: 'Remove the extra comma.' };

    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
    if (!match) {
      return { ok: false, message: `"${part}" isn't a page or range. Write pages like 1-3,5.` };
    }
    const start = Number(match[1]);
    const end = match[2] === undefined ? start : Number(match[2]);
    if (start < 1 || end < 1 || start > pageCount || end > pageCount) return outOfRange();
    if (start > end) {
      return { ok: false, message: `Write "${part}" low to high, like ${end}-${start}.` };
    }
    for (let p = start; p <= end; p++) {
      if (seen.has(p)) return { ok: false, message: `Page ${p} is listed more than once.` };
      seen.add(p);
      pages.push(p);
    }
  }
  return { ok: true, pages };
}

/** Paper sheets used. Double-sided puts two pages on a sheet; no blank page is added. */
export function countSheets(selectedPages: number, copies: number, sides: Sides): number {
  return sides === 'SINGLE' ? selectedPages * copies : Math.ceil(selectedPages / 2) * copies;
}

export interface PricingRates {
  basis: PricingBasis;
  bwRatePaise: number;
  colourRatePaise: number;
  minimumChargePaise: number;
}

export interface PriceInput {
  selectedPages: number;
  copies: number;
  colourMode: ColourMode;
  sides: Sides;
}

export interface Price {
  /** Printed sides, or sheets when priced per sheet. */
  billableUnits: number;
  sheets: number;
  ratePaise: number;
  subtotalPaise: number;
  amountPaise: number;
}

/** README §9: billable units × rate, never less than the minimum charge. */
export function calculatePrice(input: PriceInput, rates: PricingRates): Price {
  for (const [name, value] of Object.entries({
    selectedPages: input.selectedPages,
    copies: input.copies,
    ...rates,
  })) {
    if (typeof value === 'number' && (!Number.isInteger(value) || value < 0)) {
      throw new RangeError(`${name} must be a whole number of at least 0`);
    }
  }
  const sheets = countSheets(input.selectedPages, input.copies, input.sides);
  const billableUnits = rates.basis === 'PER_SIDE' ? input.selectedPages * input.copies : sheets;
  const ratePaise = input.colourMode === 'COLOUR' ? rates.colourRatePaise : rates.bwRatePaise;
  const subtotalPaise = billableUnits * ratePaise;
  return {
    billableUnits,
    sheets,
    ratePaise,
    subtotalPaise,
    amountPaise: Math.max(subtotalPaise, rates.minimumChargePaise),
  };
}

/** Most PDFs in one order. Each is printed back to back as one job. */
export const MAX_ORDER_FILES = 10;

export interface OrderPrice {
  /** Price of each PDF on its own, before the order's minimum charge. */
  items: Omit<Price, 'amountPaise'>[];
  billableUnits: number;
  sheets: number;
  subtotalPaise: number;
  /** What the student pays: the subtotal, never less than one minimum charge per order. */
  amountPaise: number;
}

/** Several PDFs in one order: each priced as usual, the minimum charge applied once overall. */
export function calculateOrderPrice(items: PriceInput[], rates: PricingRates): OrderPrice {
  if (items.length === 0) throw new RangeError('An order needs at least one PDF');
  const priced = items.map((item) => {
    const p = calculatePrice(item, rates);
    return {
      billableUnits: p.billableUnits,
      sheets: p.sheets,
      ratePaise: p.ratePaise,
      subtotalPaise: p.subtotalPaise,
    };
  });
  const sum = (key: 'billableUnits' | 'sheets' | 'subtotalPaise') =>
    priced.reduce((total, p) => total + p[key], 0);
  const subtotalPaise = sum('subtotalPaise');
  return {
    items: priced,
    billableUnits: sum('billableUnits'),
    sheets: sum('sheets'),
    subtotalPaise,
    amountPaise: Math.max(subtotalPaise, rates.minimumChargePaise),
  };
}

/** ₹24.00 style, from integer paise. */
export function formatRupees(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const rest = String(paise % 100).padStart(2, '0');
  return `\u20B9${rupees.toLocaleString('en-IN')}.${rest}`;
}
