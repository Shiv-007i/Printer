import { PageShell } from '@/components/app-header';
import { RiseText } from '@/components/rise-text';

interface AuthLayoutProps {
  title: string;
  intro: string;
  children: React.ReactNode;
  aside: React.ReactNode;
}

export function AuthLayout({ title, intro, children, aside }: AuthLayoutProps) {
  return (
    <PageShell>
      <main className="grid flex-1 items-start gap-8 pt-4 pb-16 lg:grid-cols-[minmax(0,28rem)_minmax(0,22rem)] lg:justify-center lg:gap-16 lg:pt-12">
        <div>
          <h1 className="text-4xl font-extrabold tracking-[-0.03em]">
            <RiseText>{title}</RiseText>
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">{intro}</p>
          <div className="mt-8 rounded-xl bg-card p-5 shadow-[0_1px_2px_rgb(20_33_63/0.08)] sm:p-7">
            {children}
          </div>
        </div>
        <aside className="lg:pt-24">{aside}</aside>
      </main>
    </PageShell>
  );
}

/** A note for teachers trying the demo. Looks like a slip clipped to the page, not an alert. */
export function DemoNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-l-4 border-primary pl-4 text-muted-foreground">
      <p className="font-semibold text-foreground">Trying the demo?</p>
      <div className="mt-2 space-y-2">{children}</div>
    </div>
  );
}
