import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from '@/lib/pdf';
import { cn } from '@/lib/utils';

interface PdfPageProps {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  /** CSS width in pixels; the canvas is drawn sharper on high-density screens. */
  width: number;
  /** Shows the page as the black & white printer will print it. */
  greyscale?: boolean;
  /** Waits until the page scrolls into view, for long lists of thumbnails. */
  lazy?: boolean;
  className?: string;
}

const A4_RATIO = 841.89 / 595.28;

/** One PDF page drawn to a canvas. Purely visual; callers provide the accessible label. */
export function PdfPage({ pdf, pageNumber, width, greyscale, lazy, className }: PdfPageProps) {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // pdf.js refuses a second render into a canvas until the first has finished or cancelled.
  const lastRender = useRef<Promise<unknown>>(Promise.resolve());
  const [visible, setVisible] = useState(!lazy);
  const [ratio, setRatio] = useState(A4_RATIO);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    if (visible || !holder.current) return;
    const observer = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && setVisible(true),
      { rootMargin: '300px' },
    );
    observer.observe(holder.current);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible || width <= 0) return;
    let cancelled = false;
    let cancel = () => {};

    const run = lastRender.current.then(async () => {
      const target = canvas.current;
      if (cancelled || !target) return;
      const page = await pdf.getPage(pageNumber);
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      setRatio(base.height / base.width);
      const viewport = page.getViewport({ scale: (width * window.devicePixelRatio) / base.width });
      target.width = Math.floor(viewport.width);
      target.height = Math.floor(viewport.height);
      const task = page.render({ canvas: target, viewport });
      cancel = () => task.cancel();
      await task.promise;
      if (!cancelled) setDrawn(true);
    });
    lastRender.current = run.catch(() => {});
    return () => {
      cancelled = true;
      cancel();
    };
  }, [pdf, pageNumber, width, visible]);

  return (
    <div
      ref={holder}
      className={cn('relative overflow-hidden bg-white', className)}
      style={{ width, height: Math.round(width * ratio) }}
    >
      {!drawn && (
        <div className="absolute inset-0 animate-pulse bg-secondary/60 motion-reduce:animate-none" />
      )}
      <canvas
        ref={canvas}
        aria-hidden="true"
        className={cn('block size-full', greyscale && 'grayscale', !drawn && 'invisible')}
      />
    </div>
  );
}
