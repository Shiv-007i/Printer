import type { PublicUser } from '@campusprint/shared';
import { PageShell } from '@/components/app-header';
import { PrinterStatus } from '@/components/printer-status';
import { UploadBox } from '@/components/upload-box';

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

          <div className="mt-8">
            <UploadBox />
          </div>
        </div>

        <PrinterStatus />
      </main>
    </PageShell>
  );
}
