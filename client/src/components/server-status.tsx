import { useQuery } from '@tanstack/react-query';
import { CircleCheck, LoaderCircle, TriangleAlert } from 'lucide-react';
import { getHealth } from '@/api/client';
import { Button } from '@/components/ui/button';

export function ServerStatus() {
  const { isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ['health'],
    queryFn: getHealth,
    refetchInterval: 15_000,
  });

  return (
    <div role="status" className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2">
      {isPending ? (
        <>
          <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
          Connecting to the print server…
        </>
      ) : isError ? (
        <>
          <TriangleAlert className="size-5 text-destructive" aria-hidden />
          Can't reach the print server.
          <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>
            Try again
          </Button>
        </>
      ) : (
        <>
          <CircleCheck className="size-5 text-primary" aria-hidden />
          Connected to the print server
        </>
      )}
    </div>
  );
}
