import { Printer } from 'lucide-react';
import { Link } from 'react-router';
import { PageShell } from '@/components/app-header';
import { Button } from '@/components/ui/button';

export function MyPrintsPage() {
  return (
    <PageShell>
      <main className="flex-1 pt-4 pb-16 lg:pt-10">
        <h1 className="text-4xl font-extrabold tracking-[-0.03em]">My prints</h1>
        <div className="mt-8 rounded-xl bg-card px-6 py-12 text-center">
          <Printer className="mx-auto size-10 text-muted-foreground" aria-hidden />
          <p className="mt-3 text-lg font-semibold">No prints yet</p>
          <p className="mt-1 text-muted-foreground">
            Your orders and pickup tokens will show up here.
          </p>
          <Button asChild variant="outline" className="mt-6 h-11 px-5">
            <Link to="/">Back to home</Link>
          </Button>
        </div>
      </main>
    </PageShell>
  );
}
