import { Minus, Plus } from 'lucide-react';
import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import type { PageMode } from '@/lib/basket';
export type { PageMode };

interface PrintSettingsProps {
  copies: number;
  maxCopies: number;
  onCopiesChange: (copies: number) => void;
  pageMode: PageMode;
  onPageModeChange: (mode: PageMode) => void;
  pageRange: string;
  onPageRangeChange: (range: string) => void;
  rangeError?: string;
  pageCount: number;
}

export function PrintSettings(props: PrintSettingsProps) {
  const ids = { copies: useId(), range: useId(), rangeHint: useId(), rangeError: useId() };
  const { copies, maxCopies } = props;

  return (
    <div className="grid gap-6">
      <div>
        <h2 id={ids.copies} className="font-semibold">
          Copies
        </h2>
        <div role="group" aria-labelledby={ids.copies} className="mt-2 flex items-center gap-3">
          <Button
            variant="outline"
            className="size-12 rounded-full"
            aria-label="One copy fewer"
            disabled={copies <= 1}
            onClick={() => props.onCopiesChange(copies - 1)}
          >
            <Minus aria-hidden />
          </Button>
          <output aria-live="polite" className="w-12 text-center text-3xl font-bold tabular-nums">
            {copies}
          </output>
          <Button
            variant="outline"
            className="size-12 rounded-full"
            aria-label="One more copy"
            disabled={copies >= maxCopies}
            onClick={() => props.onCopiesChange(copies + 1)}
          >
            <Plus aria-hidden />
          </Button>
        </div>
      </div>

      <fieldset>
        <legend className="font-semibold">Pages</legend>
        <div className="mt-2 grid grid-cols-2 rounded-lg bg-secondary p-1">
          {(
            [
              ['all', `All ${props.pageCount}`],
              ['custom', 'Choose pages'],
            ] as const
          ).map(([mode, label]) => (
            <label
              key={mode}
              className={cn(
                'cursor-pointer rounded-md px-3 py-2.5 text-center font-medium has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                props.pageMode === mode ? 'bg-card shadow-sm' : 'text-muted-foreground',
              )}
            >
              <input
                type="radio"
                name="page-mode"
                value={mode}
                checked={props.pageMode === mode}
                onChange={() => props.onPageModeChange(mode)}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>
        {props.pageMode === 'custom' && (
          <div className="mt-3 grid gap-2">
            <label htmlFor={ids.range} className="text-sm font-medium">
              Pages to print
            </label>
            <Input
              id={ids.range}
              inputMode="numeric"
              autoComplete="off"
              placeholder="1-3,5"
              value={props.pageRange}
              onChange={(e) => props.onPageRangeChange(e.target.value)}
              aria-invalid={props.rangeError ? true : undefined}
              aria-describedby={props.rangeError ? ids.rangeError : ids.rangeHint}
              className="h-12 bg-card px-4 text-base md:text-base"
            />
            {props.rangeError ? (
              <p id={ids.rangeError} className="text-sm font-medium text-destructive">
                {props.rangeError}
              </p>
            ) : (
              <p id={ids.rangeHint} className="text-sm text-muted-foreground">
                Pages and ranges, separated by commas. For example 1-3,5.
              </p>
            )}
          </div>
        )}
      </fieldset>

      <div className="border-t pt-4 text-muted-foreground">
        <p className="font-semibold text-foreground">Black &amp; white, one side of each sheet</p>
        <p className="mt-1">
          All three shop printers are black &amp; white. Double-sided printing isn't offered yet.
        </p>
      </div>
    </div>
  );
}
