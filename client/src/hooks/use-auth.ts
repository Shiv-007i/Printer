import type { MeResponse } from '@campusprint/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMe, login, logout, signup } from '@/api/auth';
import { clearBasket } from '@/lib/basket';

const ME = ['me'] as const;

/** The signed-in user, or null. Undefined only while the first check is loading. */
export function useAuth() {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ME, queryFn: getMe });
  return { user: data?.user, isPending, isError, refetch };
}

function useSetMe() {
  const queryClient = useQueryClient();
  return (data: MeResponse) => {
    // Drop anything cached for the previous user before showing the new one.
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    queryClient.setQueryData(ME, data);
  };
}

export function useLogin() {
  const setMe = useSetMe();
  return useMutation({ mutationFn: login, onSuccess: setMe });
}

export function useSignup() {
  const setMe = useSetMe();
  return useMutation({ mutationFn: signup, onSuccess: setMe });
}

export function useLogout() {
  const setMe = useSetMe();
  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      clearBasket();
      setMe({ user: null });
    },
  });
}
