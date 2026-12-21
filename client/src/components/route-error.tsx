import { RefreshCw } from 'lucide-react';
import { useRouteError } from 'react-router';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';

const RELOAD_KEY = 'cp.reloadedAt';

/**
 * A page's code couldn't be fetched. This happens when the app was restarted or rebuilt while
 * the tab was open: the tab still asks for the old file. A fresh load fixes it.
 */
function isStaleCode(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
    message,
  );
}

/** Reloads at most once every 10 s, so a real outage can't cause a reload loop. */
export function reloadOnce() {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
  if (Date.now() - last < 10_000) return false;
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  window.location.reload();
  return true;
}

/** Shown instead of a page that crashed or couldn't load. Used by both sites. */
export function RouteError() {
  const error = useRouteError();
  const stale = isStaleCode(error);
  if (stale && reloadOnce()) return null;
  console.error('Page error:', error);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 text-center">
      <Logo />
      <h1 className="mt-8 text-xl font-bold">
        {stale ? 'The app was just updated' : 'Something went wrong on this page'}
      </h1>
      <p className="mt-2 text-muted-foreground">
        {stale
          ? 'Reload the page to get the latest version. Your order and uploads are saved.'
          : 'Reload the page to try again. Your order and uploads are saved.'}
      </p>
      <Button className="mt-6 h-11 px-5" onClick={() => window.location.reload()}>
        <RefreshCw aria-hidden /> Reload the page
      </Button>
    </div>
  );
}
