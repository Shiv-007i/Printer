import {
  jobListResponseSchema,
  jobResponseSchema,
  quoteResponseSchema,
  type CreateQuote,
} from '@campusprint/shared';
import { z } from 'zod';
import { apiFetch, apiPost } from './client';

export const createQuote = (body: CreateQuote) =>
  apiPost('/api/quotes', quoteResponseSchema, body).then((r) => r.quote);
export const getQuote = (id: string) =>
  apiFetch(`/api/quotes/${encodeURIComponent(id)}`, quoteResponseSchema).then((r) => r.quote);
export const confirmQuote = (id: string, printer: string) =>
  apiPost(`/api/quotes/${encodeURIComponent(id)}/confirm`, jobResponseSchema, { printer }).then(
    (r) => r.job,
  );

export const getJobs = () => apiFetch('/api/jobs', jobListResponseSchema).then((r) => r.jobs);
export const getJob = (id: string) =>
  apiFetch(`/api/jobs/${encodeURIComponent(id)}`, jobResponseSchema).then((r) => r.job);
export const collectJob = (id: string) =>
  apiPost(`/api/jobs/${encodeURIComponent(id)}/collect`, jobResponseSchema).then((r) => r.job);

export const setDemoSpeed = (speed: number) =>
  apiFetch('/api/shop/demo-speed', z.object({ demoSpeed: z.number() }), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ speed }),
  });
