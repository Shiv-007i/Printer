import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { getShopStatus } from '@/api/auth';
import { AppHeader } from '@/components/app-header';
import { PickupSlip } from '@/components/pickup-slip';
import { RiseText } from '@/components/rise-text';
import { Button } from '@/components/ui/button';
import { storyPosition } from '@/lib/story';
import { cn } from '@/lib/utils';

/** The ground behind each part of the story. The two middle ones carry white text. */
const GROUNDS = [
  { colour: [230, 238, 248], dark: false },
  { colour: [189, 18, 89], dark: true },
  { colour: [20, 33, 63], dark: true },
  { colour: [230, 238, 248], dark: false },
] as const;

/** What signed-out visitors see: one page going through the printer as they scroll. */
export function LandingPage({ signedOut }: { signedOut: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const position = useRef(0);
  const textTops = useRef<number[]>([]);
  const [scene, setScene] = useState<'loading' | 'live' | 'none'>('loading');

  useEffect(() => {
    const page = root.current!;
    let centres: number[] = [];
    const paint = () => {
      const at = storyPosition(centres, scrollY + innerHeight / 2);
      position.current = at;
      const i = Math.min(GROUNDS.length - 2, Math.floor(at));
      const from = GROUNDS[i]!.colour;
      const to = GROUNDS[i + 1]!.colour;
      const mixed = from.map((c, k) => Math.round(c + (to[k]! - c) * (at - i)));
      page.style.setProperty('--ground', `rgb(${mixed.join(' ')})`);
      page.toggleAttribute('data-dark', GROUNDS[Math.round(at)]!.dark);
    };
    const measure = () => {
      centres = [...page.querySelectorAll('section')].map((s) => {
        const box = s.getBoundingClientRect();
        return box.top + scrollY + box.height / 2;
      });
      textTops.current = [...page.querySelectorAll('[data-text]')].map(
        (text) => innerHeight - text.clientHeight - 40,
      );
      // The first and last pictures belong to the very top and bottom of the page.
      centres[0] = Math.min(centres[0]!, innerHeight / 2);
      const end = document.documentElement.scrollHeight - innerHeight / 2;
      centres[centres.length - 1] = Math.min(centres.at(-1)!, end);
      paint();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(page);
    addEventListener('resize', measure);
    addEventListener('scroll', paint, { passive: true });
    return () => {
      observer.disconnect();
      removeEventListener('resize', measure);
      removeEventListener('scroll', paint);
    };
  }, []);

  useEffect(() => {
    // Not while the login check is running: signed-in students go straight to their own page.
    if (!signedOut) return;
    let stop: (() => void) | undefined;
    let left = false;
    // Loaded on demand: three.js is large and only this page needs it.
    import('@/components/print-scene')
      .then((m) =>
        m.startPrintScene(
          canvas.current!,
          () => position.current,
          (part) => textTops.current[part] ?? innerHeight,
        ),
      )
      .then((dispose) => {
        if (left) return dispose();
        stop = dispose;
        setScene('live');
      })
      .catch(() => !left && setScene('none'));
    return () => {
      left = true;
      stop?.();
    };
  }, [signedOut]);

  return (
    <div ref={root} className="landing">
      <canvas
        ref={canvas}
        aria-hidden="true"
        className={cn(
          'pointer-events-none fixed inset-0 h-lvh w-full transition-opacity duration-700',
          scene !== 'live' && 'opacity-0',
        )}
      />
      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <div className="absolute inset-x-5 top-0 z-10 sm:inset-x-8">
          <AppHeader />
        </div>
        <main>
          <Part>
            <h1 className="text-[clamp(1.9rem,10.2vw,3.4rem)] lg:text-[clamp(2.5rem,5.3vw,4.9rem)] leading-none font-extrabold tracking-[-0.045em]">
              <RiseText>Skip the lunch-break rush.</RiseText>{' '}
              <span className="block">
                <RiseText>Print from class.</RiseText>
              </span>
            </h1>
            <p className="mt-5 max-w-[42ch] text-lg leading-relaxed text-muted-foreground lg:text-xl">
              Send your PDF, confirm your order and get a pickup token. Collect your print when
              you're free.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild className="h-12 px-6 text-base">
                <Link to="/login">Log in with your college email</Link>
              </Button>
              <Button asChild variant="outline" className="h-12 px-6 text-base">
                <Link to="/signup">Create an account</Link>
              </Button>
            </div>
            <ShopLine />
          </Part>
          <Part right>
            <PartTitle>See every page before you send it.</PartTitle>
            <PartText>
              The preview shows your pages in black and white, just as they'll print. Pick the pages
              and copies, and you'll see the price before you order.
            </PartText>
          </Part>
          <Part>
            <PartTitle>Your place in line is saved.</PartTitle>
            <PartText>
              Orders print in the order they were confirmed. Stay in class and watch yours move up,
              sheet by sheet.
            </PartText>
          </Part>
          <Part right>
            <PartTitle>Show your token. Take your prints.</PartTitle>
            <PartText>
              When your order is ready, show the token at the counter and collect it.
            </PartText>
            <Button asChild className="mt-7 h-12 px-6 text-base">
              <Link to="/login">Print something</Link>
            </Button>
            {scene === 'none' && (
              <div className="mt-10">
                <PickupSlip
                  token="K7P-3QX"
                  position="Ready to collect"
                  currentStep={3}
                  caption="An example of the slip you'll get"
                />
              </div>
            )}
          </Part>
        </main>
      </div>
    </div>
  );
}

/** One screen of the story. The text stays put for a while as the page scrolls past. */
function Part({ right, children }: { right?: boolean; children: React.ReactNode }) {
  return (
    <section className="min-h-[140svh]">
      <div
        className={cn(
          'sticky top-0 flex min-h-svh flex-col justify-end pt-24 pb-10 lg:w-[47%] lg:justify-center lg:pb-16',
          right && 'lg:ml-auto lg:w-[42%]',
        )}
      >
        <div data-text>{children}</div>
      </div>
    </section>
  );
}

const PartTitle = ({ children }: { children: string }) => (
  <h2 className="text-[clamp(2.3rem,5vw,4.5rem)] leading-none font-extrabold tracking-[-0.04em] text-balance">
    {children}
  </h2>
);

const PartText = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-5 max-w-[42ch] text-lg leading-relaxed text-muted-foreground lg:text-xl">
    {children}
  </p>
);

/** The shop right now, from the server. Left out if it can't be reached. */
function ShopLine() {
  const { data } = useQuery({
    queryKey: ['shop-status'],
    queryFn: getShopStatus,
    refetchInterval: 10_000,
  });
  const waiting = data?.queueLength ?? 0;
  return (
    <p className="mt-6 min-h-6 font-medium" role="status">
      {data &&
        (!data.isOpen
          ? 'The shop is closed right now.'
          : waiting === 0
            ? 'The shop is open and no one is waiting.'
            : `The shop is open with ${waiting} ${waiting === 1 ? 'order' : 'orders'} in line.`)}
    </p>
  );
}
