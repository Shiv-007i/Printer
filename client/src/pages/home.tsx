import { Logo } from '@/components/logo';
import { PickupSlip } from '@/components/pickup-slip';
import { ServerStatus } from '@/components/server-status';

export function HomePage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
      <header className="py-5">
        <Logo />
      </header>

      <main className="grid flex-1 items-center gap-12 pt-6 pb-16 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:pt-0">
        <div>
          <h1 className="text-[clamp(2.3rem,5vw,3.75rem)] leading-[1.04] font-extrabold tracking-[-0.035em]">
            <span className="block text-balance">
              Skip the <span className="whitespace-nowrap">lunch-break rush.</span>
            </span>{' '}
            <span className="block">Print from class.</span>
          </h1>
          <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-muted-foreground">
            Send your PDF, pay online and get a pickup token. Collect your print when you're free.
          </p>
          <div className="mt-8 border-t pt-5">
            <p className="font-semibold">Ordering isn't open yet.</p>
            <div className="mt-1 text-muted-foreground">
              <ServerStatus />
            </div>
          </div>
        </div>

        <div className="flex justify-center lg:justify-end">
          <PickupSlip
            token="K7P-3QX"
            position="3rd in line"
            currentStep={1}
            caption="An example of the slip you'll get"
          />
        </div>
      </main>
    </div>
  );
}
