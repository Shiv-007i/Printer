import { describe, expect, it } from 'vitest';
import {
  calculateOrderPrice,
  calculatePrice,
  countSheets,
  formatRupees,
  parsePageRange,
  type PricingRates,
} from '../src/print.js';

describe('parsePageRange', () => {
  const pages = (input: string, count = 10) => {
    const r = parsePageRange(input, count);
    if (!r.ok) throw new Error(r.message);
    return r.pages;
  };
  const error = (input: string, count = 10) => {
    const r = parsePageRange(input, count);
    if (r.ok) throw new Error(`expected an error for "${input}"`);
    return r.message;
  };

  it('treats empty and "all" as every page', () => {
    expect(pages('', 3)).toEqual([1, 2, 3]);
    expect(pages(' ALL ', 3)).toEqual([1, 2, 3]);
  });

  it('reads single pages and ranges in the order written', () => {
    expect(pages('1-3,5')).toEqual([1, 2, 3, 5]);
    expect(pages(' 7 , 2 - 3 ')).toEqual([7, 2, 3]);
    expect(pages('4-4')).toEqual([4]);
  });

  it('rejects pages outside the PDF', () => {
    expect(error('0')).toMatch(/1 to 10/);
    expect(error('9-11')).toMatch(/has 10 pages/);
    expect(error('2', 1)).toMatch(/has 1 page\./);
  });

  it('rejects repeated pages', () => {
    expect(error('1-3,2')).toBe('Page 2 is listed more than once.');
    expect(error('5,5')).toBe('Page 5 is listed more than once.');
  });

  it('rejects malformed input', () => {
    expect(error('1-')).toMatch(/isn't a page or range/);
    expect(error('a')).toMatch(/isn't a page or range/);
    expect(error('1.5')).toMatch(/isn't a page or range/);
    expect(error('-2')).toMatch(/isn't a page or range/);
    expect(error('1,,2')).toBe('Remove the extra comma.');
    expect(error('5-3')).toBe('Write "5-3" low to high, like 3-5.');
    expect(error('1,'.repeat(150))).toBe('That page range is too long.');
  });
});

describe('countSheets', () => {
  it('uses one sheet per page single-sided', () => {
    expect(countSheets(5, 2, 'SINGLE')).toBe(10);
  });
  it('pairs pages double-sided, with an odd last page on its own sheet', () => {
    expect(countSheets(4, 1, 'DOUBLE')).toBe(2);
    expect(countSheets(5, 1, 'DOUBLE')).toBe(3);
    expect(countSheets(5, 3, 'DOUBLE')).toBe(9);
  });
});

describe('calculatePrice', () => {
  const rates: PricingRates = {
    basis: 'PER_SIDE',
    bwRatePaise: 200,
    colourRatePaise: 1000,
    minimumChargePaise: 200,
  };
  const bw = { colourMode: 'BW', sides: 'SINGLE' } as const;

  it('charges per printed side in B&W', () => {
    expect(calculatePrice({ ...bw, selectedPages: 6, copies: 2 }, rates)).toMatchObject({
      billableUnits: 12,
      sheets: 12,
      amountPaise: 2400,
    });
  });

  it('uses the colour rate for colour', () => {
    const p = calculatePrice(
      { selectedPages: 3, copies: 1, colourMode: 'COLOUR', sides: 'SINGLE' },
      rates,
    );
    expect(p.amountPaise).toBe(3000);
  });

  it('charges both sides of a double-sided sheet per side', () => {
    const p = calculatePrice(
      { selectedPages: 5, copies: 1, colourMode: 'BW', sides: 'DOUBLE' },
      rates,
    );
    expect(p).toMatchObject({ billableUnits: 5, sheets: 3, amountPaise: 1000 });
  });

  it('can charge per sheet instead', () => {
    const p = calculatePrice(
      { selectedPages: 5, copies: 1, colourMode: 'BW', sides: 'DOUBLE' },
      { ...rates, basis: 'PER_SHEET' },
    );
    expect(p).toMatchObject({ billableUnits: 3, amountPaise: 600 });
  });

  it('applies the minimum charge', () => {
    const p = calculatePrice({ ...bw, selectedPages: 1, copies: 1 }, { ...rates, bwRatePaise: 50 });
    expect(p).toMatchObject({ subtotalPaise: 50, amountPaise: 200 });
  });

  it('only accepts whole numbers, so money never becomes a fraction', () => {
    expect(() => calculatePrice({ ...bw, selectedPages: 1.5, copies: 1 }, rates)).toThrow(
      RangeError,
    );
    expect(() =>
      calculatePrice({ ...bw, selectedPages: 1, copies: 1 }, { ...rates, bwRatePaise: 2.5 }),
    ).toThrow(RangeError);
    const p = calculatePrice({ ...bw, selectedPages: 299, copies: 50 }, rates);
    expect(Number.isInteger(p.amountPaise)).toBe(true);
  });
});

describe('formatRupees', () => {
  it('shows rupees and paise', () => {
    expect(formatRupees(200)).toBe('\u20B92.00');
    expect(formatRupees(2405)).toBe('\u20B924.05');
    expect(formatRupees(12345600)).toBe('\u20B91,23,456.00');
  });
});

describe('calculateOrderPrice', () => {
  const rates = {
    basis: 'PER_SIDE',
    bwRatePaise: 200,
    colourRatePaise: 1000,
    minimumChargePaise: 200,
  } as const;
  const bw = { colourMode: 'BW', sides: 'SINGLE' } as const;

  it('adds up every PDF in the order', () => {
    const p = calculateOrderPrice(
      [
        { ...bw, selectedPages: 3, copies: 2 },
        { ...bw, selectedPages: 7, copies: 1 },
      ],
      rates,
    );
    expect(p).toMatchObject({
      billableUnits: 13,
      sheets: 13,
      subtotalPaise: 2600,
      amountPaise: 2600,
    });
    expect(p.items.map((i) => i.subtotalPaise)).toEqual([1200, 1400]);
  });

  it('applies the minimum charge once per order, not per PDF', () => {
    const tiny = { ...bw, selectedPages: 1, copies: 1 };
    const cheap = { ...rates, bwRatePaise: 50 };
    expect(calculateOrderPrice([tiny, tiny], cheap).amountPaise).toBe(200);
    expect(calculateOrderPrice([tiny, tiny, tiny, tiny, tiny], cheap).amountPaise).toBe(250);
  });

  it('refuses an empty order', () => {
    expect(() => calculateOrderPrice([], rates)).toThrow(RangeError);
  });
});
