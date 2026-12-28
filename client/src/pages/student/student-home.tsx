import type { PublicUser } from '@campusprint/shared';
import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router';
import { PageShell } from '@/components/app-header';
import { PrinterStatus } from '@/components/printer-status';
import { RiseText } from '@/components/rise-text';
import { Button } from '@/components/ui/button';
import { UploadBox } from '@/components/upload-box';
import { useBasket } from '@/lib/basket';

export function StudentHome({ user }: { user: PublicUser }) {
  const firstName = user.name.split(' ')[0];
  const basket = useBasket(user.id);
  const count = basket.items.length;
  const last = basket.items[count - 1];

  return (
    <PageShell>
      <main className="grid flex-1 grid-cols-[minmax(0,1fr)] content-start gap-8 pt-4 pb-16 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-12 lg:pt-10">
        <div className="min-w-0">
          <h1 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">
            <RiseText>{`Hi ${firstName}`}</RiseText>
          </h1>
          <p className="mt-2 text-lg text-muted-foreground">
            {user.rollNumber} · What do you need printed?
          </p>

          {last && (
            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-card p-4 sm:p-5">
              <ShoppingBag className="size-6 shrink-0 text-primary" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  Your order has {count} {count === 1 ? 'PDF' : 'PDFs'}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {basket.items.map((i) => i.name).join(', ')}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" className="h-11" onClick={basket.clear}>
                  Start over
                </Button>
                <Button asChild className="h-11 px-5">
                  <Link to={`/new/${last.uploadId}`}>Back to your order</Link>
                </Button>
              </div>
            </div>
          )}

          <div className={last ? 'mt-4' : 'mt-8'}>
            <UploadBox addingToOrder={Boolean(last) && !basket.isFull} />
          </div>
        </div>

        <PrinterStatus />
      </main>
    </PageShell>
  );
}
