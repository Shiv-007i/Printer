import { MAX_ORDER_FILES } from '@campusprint/shared';
import { useMemo, useSyncExternalStore } from 'react';

export type PageMode = 'all' | 'custom';

/** One PDF in the order being put together, with its own print settings. */
export interface BasketItem {
  uploadId: string;
  name: string;
  pageCount: number;
  copies: number;
  pageMode: PageMode;
  pageRange: string;
}

interface Saved {
  userId: string;
  items: BasketItem[];
}

/**
 * The order being put together, kept in this browser tab until it's confirmed (Phase 3). It
 * belongs to one student: another login in the same tab starts with an empty basket. Settings
 * here are only the student's choices; the server checks and prices everything again.
 */
const KEY = 'cp.basket';
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: Saved | null } = { raw: null, value: null };

function read(): Saved | null {
  const raw = sessionStorage.getItem(KEY);
  if (raw !== cache.raw) {
    let value: Saved | null;
    try {
      value = raw ? (JSON.parse(raw) as Saved) : null;
    } catch {
      value = null;
    }
    cache = { raw, value };
  }
  return cache.value;
}

function write(userId: string, items: BasketItem[]) {
  if (items.length === 0) sessionStorage.removeItem(KEY);
  else sessionStorage.setItem(KEY, JSON.stringify({ userId, items } satisfies Saved));
  listeners.forEach((l) => l());
}

const EMPTY: BasketItem[] = [];

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function clearBasket() {
  sessionStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}

export function useBasket(userId: string) {
  const saved = useSyncExternalStore(subscribe, read);
  const items = saved?.userId === userId ? saved.items : EMPTY;
  const actions = useMemo(() => basketActions(userId), [userId]);
  return { items, isFull: items.length >= MAX_ORDER_FILES, ...actions };
}

/** Changes to one student's basket. Stable for a given student, so safe in effect deps. */
function basketActions(userId: string) {
  const current = () => (read()?.userId === userId ? read()!.items : EMPTY);
  return {
    /** Adds a PDF with default settings; does nothing if it's already in, or the order is full. */
    add(item: Pick<BasketItem, 'uploadId' | 'name' | 'pageCount'>) {
      const now = current();
      if (now.some((i) => i.uploadId === item.uploadId) || now.length >= MAX_ORDER_FILES) return;
      write(userId, [...now, { ...item, copies: 1, pageMode: 'all', pageRange: '' }]);
    },
    update(uploadId: string, change: Partial<Omit<BasketItem, 'uploadId'>>) {
      write(
        userId,
        current().map((i) => (i.uploadId === uploadId ? { ...i, ...change } : i)),
      );
    },
    remove(uploadId: string) {
      write(
        userId,
        current().filter((i) => i.uploadId !== uploadId),
      );
    },
    clear: clearBasket,
  };
}
