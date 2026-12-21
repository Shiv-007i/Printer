import { LogOut } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { useAuth, useLogout } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';

export function AppHeader() {
  const { user } = useAuth();
  const logout = useLogout();
  const { pathname } = useLocation();

  return (
    <header className="flex items-center justify-between gap-4 py-5">
      <Link
        to="/"
        className="rounded-md focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <Logo />
      </Link>
      {user ? (
        <nav className="flex items-center gap-1 sm:gap-2">
          <NavLink
            to="/jobs"
            className={({ isActive }) =>
              cn(
                'rounded-md px-3 py-2 font-medium hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                isActive && 'bg-secondary',
              )
            }
          >
            My prints
          </NavLink>
          <Button
            variant="ghost"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            aria-label="Log out"
            className="h-10 px-3"
          >
            <LogOut aria-hidden="true" />
            <span className="max-sm:sr-only">Log out</span>
          </Button>
        </nav>
      ) : user === null && pathname !== '/login' ? (
        <Button asChild variant="outline" className="h-10 px-4">
          <Link to="/login">Log in</Link>
        </Button>
      ) : null}
    </header>
  );
}

export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
      <AppHeader />
      {children}
    </div>
  );
}
