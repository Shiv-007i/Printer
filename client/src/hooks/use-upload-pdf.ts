import type { Upload } from '@campusprint/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { getShopStatus } from '@/api/auth';
import { ApiRequestError } from '@/api/client';
import { uploadPdf } from '@/api/uploads';

export type UploadState =
  { kind: 'idle'; error?: string } | { kind: 'uploading'; name: string; progress: number };

/**
 * Sends one PDF, with progress and cancel. Checks the obvious things in the browser first; the
 * server checks everything again.
 */
export function useUploadPdf(onUploaded: (upload: Upload) => void) {
  const abort = useRef<() => void>(() => {});
  const [state, setState] = useState<UploadState>({ kind: 'idle' });
  const { data: shop } = useQuery({ queryKey: ['shop-status'], queryFn: getShopStatus });
  const limits = shop?.limits ?? { maxUploadMb: 25, maxPdfPages: 300, maxCopies: 50 };

  useEffect(() => () => abort.current(), []);

  function start(file: File | undefined) {
    if (!file) return;
    const looksLikePdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!looksLikePdf) {
      return setState({
        kind: 'idle',
        error: `"${file.name}" isn't a PDF. Save or export it as a PDF first.`,
      });
    }
    if (file.size > limits.maxUploadMb * 1024 * 1024) {
      return setState({
        kind: 'idle',
        error: `"${file.name}" is over ${limits.maxUploadMb} MB. Choose a smaller PDF.`,
      });
    }
    setState({ kind: 'uploading', name: file.name, progress: 0 });
    const job = uploadPdf(file, (progress) =>
      setState({ kind: 'uploading', name: file.name, progress }),
    );
    abort.current = job.abort;
    job.promise.then(
      (upload) => {
        setState({ kind: 'idle' });
        onUploaded(upload);
      },
      (error: unknown) => {
        if (error instanceof ApiRequestError && error.code === 'ABORTED') {
          return setState({ kind: 'idle' });
        }
        setState({
          kind: 'idle',
          error: error instanceof ApiRequestError ? error.message : 'The upload failed. Try again.',
        });
      },
    );
  }

  return { state, start, cancel: () => abort.current(), limits };
}
