import {
  boardSchema,
  meResponseSchema,
  type LoginInput,
  type MeResponse,
} from '@campusprint/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiFetch, apiPost } from '@/api/client';

/** The operator site's own API (its own session cookie, separate from the student site). */
const API = '/api/operator';

const ME = ['op-me'] as const;
export const BOARD = ['board'] as const;

export function useOperator() {
  const { data, isPending } = useQuery({
    queryKey: ME,
    queryFn: () => apiFetch(`${API}/auth/me`, meResponseSchema),
  });
  return { user: data?.user, isPending };
}

function useSetMe() {
  const queryClient = useQueryClient();
  return (data: MeResponse) => {
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== ME[0] });
    queryClient.setQueryData(ME, data);
  };
}

export function useOperatorLogin() {
  const setMe = useSetMe();
  return useMutation({
    mutationFn: (input: LoginInput) => apiPost(`${API}/auth/login`, meResponseSchema, input),
    onSuccess: setMe,
  });
}

export function useOperatorLogout() {
  const setMe = useSetMe();
  return useMutation({
    mutationFn: () => apiPost(`${API}/auth/logout`, null),
    onSuccess: () => setMe({ user: null }),
  });
}

/** Live: refreshed every second, like the shop floor. */
export function useBoard() {
  return useQuery({
    queryKey: BOARD,
    queryFn: () => apiFetch(`${API}/board`, boardSchema),
    refetchInterval: 1000,
  });
}

const ok = z.object({ ok: z.boolean() }).loose();
const put = <T>(path: string, body: unknown, schema: z.ZodType<T>) =>
  apiFetch(`${API}${path}`, schema, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

/** One hook for every board action; the board refetches straight after. */
export function useBoardAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      action:
        | { kind: 'refill' | 'open' | 'close'; code: string }
        | { kind: 'shop'; isOpen: boolean }
        | { kind: 'speed'; speed: number },
    ) => {
      switch (action.kind) {
        case 'shop':
          return put('/shop', { isOpen: action.isOpen }, z.unknown());
        case 'speed':
          return put('/demo-speed', { speed: action.speed }, z.unknown());
        default:
          return apiPost(`${API}/printers/${encodeURIComponent(action.code)}/${action.kind}`, ok);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: BOARD }),
  });
}
