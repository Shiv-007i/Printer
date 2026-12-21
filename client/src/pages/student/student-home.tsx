import type { PublicUser } from '@campusprint/shared';
import { FileUp } from 'lucide-react';
import { PageShell } from '@/components/app-header';
import { PrinterStatus } from '@/components/printer-status';

export function StudentHome({ user }: { user: PublicUser }) {
  const firstName = user.name.split(' ')[0];
  return (
    <PageShell>
      <main className="grid flex-1 content-start gap-8 pt-4 pb-16 lg:grid-cols-[1.4fr_1fr] lg:gap-12 lg:pt-10">
        <div>
          <h1 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">Hi {firstName}</h1>
          <p className="mt-2 text-lg text-muted-foreground">
            {user.rollNumber} · What do you need printed?
          </p>

          <div className="mt-8 grid min-h-56 place-items-center rounded-xl border-2 border-dashed border-input bg-card/50 p-8 text-center">
            <div>
              <FileUp className="mx-auto size-10 text-muted-foreground" aria-hidden />
              <p className="mt-3 text-lg font-semibold">Sending PDFs opens in the next update</p>
              <p className="mt-1 text-muted-foreground">PDF only, up to 25 MB and 300 pages.</p>
            </div>
          </div>
        </div>

        <PrinterStatus />
      </main>
    </PageShell>
  );
}
