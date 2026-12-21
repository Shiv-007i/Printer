import {
  calculateOrderPrice,
  parsePageRange,
  type OrderPrice,
  type PricingRates,
} from '@campusprint/shared';
import type { BasketItem } from '@/lib/basket';

export type ItemCheck = { ok: true; pages: number[] } | { ok: false; message: string };

/** The pages this PDF will print. An empty "Choose pages" box still means every page. */
export function checkItem(item: BasketItem): ItemCheck {
  const parsed = parsePageRange(item.pageMode === 'all' ? 'all' : item.pageRange, item.pageCount);
  return parsed.ok ? { ok: true, pages: parsed.pages } : { ok: false, message: parsed.message };
}

export type OrderSummary =
  | { ok: true; files: number; pages: number; price: OrderPrice | null }
  | { ok: false; fix: BasketItem };

/** Totals for the whole order, or the first PDF whose pages need fixing. */
export function summariseOrder(
  items: BasketItem[],
  rates: PricingRates | undefined,
): OrderSummary | null {
  if (items.length === 0) return null;
  const inputs = [];
  for (const item of items) {
    const check = checkItem(item);
    if (!check.ok) return { ok: false, fix: item };
    inputs.push({
      selectedPages: check.pages.length,
      copies: item.copies,
      colourMode: 'BW',
      sides: 'SINGLE',
    } as const);
  }
  return {
    ok: true,
    files: items.length,
    pages: inputs.reduce((n, i) => n + i.selectedPages * i.copies, 0),
    price: rates ? calculateOrderPrice(inputs, rates) : null,
  };
}
