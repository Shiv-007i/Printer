import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { createQuote } from '@/api/orders';
import type { BasketItem } from '@/lib/basket';

/** Continue: the server checks and prices the basket, then the review page opens. */
export function useCheckout(items: BasketItem[]) {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () =>
      createQuote({
        items: items.map((i) => ({
          uploadId: i.uploadId,
          copies: i.copies,
          pages: i.pageMode === 'all' ? '' : i.pageRange,
        })),
      }),
    onSuccess: (quote) => navigate(`/checkout/${quote.id}`),
  });
}
