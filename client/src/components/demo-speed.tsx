import { DEMO_SPEEDS } from '@campusprint/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getShopStatus } from '@/api/auth';
import { setDemoSpeed } from '@/api/orders';
import { cn } from '@/lib/utils';

const LABELS: Record<number, string> = { 1: 'Real time', 5: '5× faster', 20: '20× faster' };

/** Demo control: run the virtual printers faster, for everyone watching. */
export function DemoSpeed({ className }: { className?: string }) {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['shop-status'], queryFn: getShopStatus });
  const change = useMutation({
    mutationFn: setDemoSpeed,
    onSuccess: () => queryClient.invalidateQueries(),
  });
  const speed = change.isPending ? change.variables : (data?.demoSpeed ?? 1);

  return (
    <div className={className}>
      <fieldset>
        <legend className="text-sm font-semibold">Demo speed</legend>
        <div className="mt-2 grid grid-cols-3 rounded-lg bg-secondary p-1">
          {DEMO_SPEEDS.map((s) => (
            <label
              key={s}
              className={cn(
                'cursor-pointer rounded-md px-2 py-2 text-center text-sm font-medium has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                speed === s ? 'bg-card shadow-sm' : 'text-muted-foreground',
              )}
            >
              <input
                type="radio"
                name="demo-speed"
                className="sr-only"
                checked={speed === s}
                onChange={() => change.mutate(s)}
              />
              {LABELS[s]}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-2 text-xs text-muted-foreground">
        Speeds up all three printers and the 8 s paper reload, for everyone.
      </p>
    </div>
  );
}
