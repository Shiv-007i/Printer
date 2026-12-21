import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// "?v=2": an older build sent this file with the wrong content type and told browsers to keep it
// for a year. A new address makes every browser fetch the fixed copy. Bump it if that recurs.
GlobalWorkerOptions.workerSrc = `${workerUrl}?v=2`;

export type { PDFDocumentProxy };

/** Opens a PDF from our own API (cookies are sent, same origin). Call destroy() when done. */
export function openPdf(url: string) {
  return getDocument({ url });
}
