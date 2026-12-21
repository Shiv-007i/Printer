import { pricingSchema, uploadResponseSchema, type Upload } from '@campusprint/shared';
import { apiFetch, ApiRequestError } from './client';
import { apiErrorSchema } from '@campusprint/shared';

export const getUpload = (id: string) =>
  apiFetch(`/api/uploads/${encodeURIComponent(id)}`, uploadResponseSchema);
export const getPricing = () => apiFetch('/api/pricing', pricingSchema);
export const uploadFileUrl = (id: string) => `/api/uploads/${encodeURIComponent(id)}/file`;

/**
 * Sends a PDF with upload progress, which fetch can't report. Phones on campus Wi-Fi can take a
 * while, so the progress bar matters.
 */
export function uploadPdf(file: File, onProgress: (fraction: number) => void) {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<Upload>((resolve, reject) => {
    xhr.open('POST', '/api/uploads');
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onerror = () =>
      reject(
        new ApiRequestError(
          0,
          'UNREACHABLE',
          "The upload didn't go through. Check your connection and try again.",
        ),
      );
    xhr.onabort = () => reject(new ApiRequestError(0, 'ABORTED', 'Upload cancelled.'));
    xhr.onload = () => {
      if (xhr.status === 201) {
        const parsed = uploadResponseSchema.safeParse(xhr.response);
        if (parsed.success) return resolve(parsed.data.upload);
      }
      const error = apiErrorSchema.safeParse(xhr.response);
      reject(
        error.success
          ? new ApiRequestError(xhr.status, error.data.error.code, error.data.error.message)
          : new ApiRequestError(xhr.status, 'UPLOAD_FAILED', 'The upload failed. Try again.'),
      );
    };
    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });
  return { promise, abort: () => xhr.abort() };
}
