import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

const STEPS = ['Ordered', 'In queue', 'Printing', 'Ready', 'Collected'] as const;

interface PickupSlipProps {
  token: string;
  position: string;
  /** Index into the five steps of a print's life. */
  currentStep: number;
  caption: string;
}

/** The pickup token, printed on a slip that feeds out of a printer slot. */
export function PickupSlip({ token, position, currentStep, caption }: PickupSlipProps) {
  return (
    <figure className="w-full max-w-md">
      <div className="relative z-10 h-5 rounded-full bg-foreground shadow-md" aria-hidden="true" />
      <div className="-mt-2.5 overflow-hidden px-4 pb-6 sm:px-6">
        <div className="drop-shadow-[0_5px_5px_rgb(20_33_63/0.14)]">
          <div className="slip-edge animate-feed bg-card px-2 pt-10 sm:px-5 pb-12 text-center motion-reduce:animate-none">
            <p className="text-muted-foreground">Your pickup token</p>
            <p className="mt-1 text-[clamp(2.75rem,14vw,4.25rem)] leading-none font-extrabold tracking-tight whitespace-nowrap">
              {token}
            </p>
            <p className="mt-4 text-lg font-semibold text-primary">{position}</p>

            <ol className="mt-8 flex">
              {STEPS.map((step, i) => {
                const done = i < currentStep;
                const current = i === currentStep;
                return (
                  <li
                    key={step}
                    aria-current={current ? 'step' : undefined}
                    className="relative flex flex-1 flex-col items-center gap-2"
                  >
                    {i > 0 && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'absolute top-2.5 right-1/2 h-0.5 w-full',
                          i <= currentStep ? 'bg-primary' : 'bg-border',
                        )}
                      />
                    )}
                    <span
                      className={cn(
                        'relative z-10 grid size-5 place-items-center rounded-full border-2 bg-card',
                        done && 'border-primary bg-primary text-primary-foreground',
                        current && 'border-primary',
                      )}
                    >
                      {done && <Check className="size-3" strokeWidth={4} aria-hidden="true" />}
                      {current && <span className="size-2 rounded-full bg-primary" />}
                    </span>
                    <span
                      className={cn('text-xs', current ? 'font-bold' : 'text-muted-foreground')}
                    >
                      {step}
                      {done && <span className="sr-only"> (done)</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
      <figcaption className="text-center text-sm text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}
