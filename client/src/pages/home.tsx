import { Link } from 'react-router';
import { PageShell } from '@/components/app-header';
import { PickupSlip } from '@/components/pickup-slip';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { StudentHome } from '@/pages/student/student-home';

export function HomePage() {
  const { user } = useAuth();
  if (user) return <StudentHome user={user} />;

  return (
    <PageShell>
      <main className="grid flex-1 items-center gap-12 pt-6 pb-16 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:pt-0">
        <div>
          <h1 className="text-[clamp(2.3rem,5vw,3.75rem)] leading-[1.04] font-extrabold tracking-[-0.035em]">
            <span className="block text-balance">
              Skip the <span className="whitespace-nowrap">lunch-break rush.</span>
            </span>{' '}
            <span className="block">Print from class.</span>
          </h1>
          <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-muted-foreground">
            Send your PDF, confirm your order and get a pickup token. Collect your print when you're
            free.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild className="h-12 px-6 text-base">
              <Link to="/login">Log in with your college email</Link>
            </Button>
            <Button asChild variant="outline" className="h-12 px-6 text-base">
              <Link to="/signup">Create an account</Link>
            </Button>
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
    </PageShell>
  );
}
