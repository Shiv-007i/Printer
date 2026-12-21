import { useEffect, useState } from 'react';
import { openPdf, type PDFDocumentProxy } from '@/lib/pdf';

type PdfState =
  { status: 'loading' } | { status: 'ready'; pdf: PDFDocumentProxy } | { status: 'error' };

type Loaded = { url: string; pdf: PDFDocumentProxy | null };

/** Loads a PDF for preview and frees its worker when the page is left. */
export function usePdf(url: string | null): PdfState {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!url) return;
    const task = openPdf(url);
    let active = true;
    task.promise.then(
      (pdf) => active && setLoaded({ url, pdf }),
      (error: unknown) => {
        // Keep the real reason in the console; the page shows a plain message.
        console.error('PDF preview failed:', error);
        if (active) setLoaded({ url, pdf: null });
      },
    );
    return () => {
      active = false;
      void task.destroy();
    };
  }, [url]);

  // A result for an older URL means the new one is still loading.
  if (!url || loaded?.url !== url) return { status: 'loading' };
  return loaded.pdf ? { status: 'ready', pdf: loaded.pdf } : { status: 'error' };
}
