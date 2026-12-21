import { LoaderCircle } from 'lucide-react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/hooks/use-auth';

/** Cosmetic only: the server checks every request. Sends signed-out visitors to log in. */
export function RequireStudent() {
  const { user, isPending } = useAuth();
  const location = useLocation();

  if (isPending) {
    return (
      <div role="status" className="grid min-h-dvh place-items-center text-muted-foreground">
        <LoaderCircle className="size-6 animate-spin motion-reduce:animate-none" aria-hidden />
        <span className="sr-only">Loading</span>
      </div>
    );
  }
  if (!user) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  }
  return <Outlet />;
}
