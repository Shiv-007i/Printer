import request from 'supertest';
import { createApp } from '../../src/app.js';
import { PASSWORD } from './db.js';
import { makePdf } from './pdf.js';

export const app = createApp();
export type Agent = ReturnType<typeof request.agent>;

export async function student(n: 1 | 2): Promise<Agent> {
  const agent = request.agent(app);
  await agent
    .post('/api/auth/login')
    .send({ email: `22cs00${n}@xyzcollege.edu.in`, password: PASSWORD });
  return agent;
}

export async function operator(): Promise<Agent> {
  const agent = request.agent(app);
  await agent
    .post('/api/operator/auth/login')
    .send({ email: 'operator1@xyzcollege.edu.in', password: PASSWORD });
  return agent;
}

/** Uploads a blank PDF and returns its id. */
export async function uploadPdf(agent: Agent, pages: number, name = 'notes.pdf'): Promise<string> {
  const res = await agent
    .post('/api/uploads')
    .attach('file', await makePdf(pages), { filename: name, contentType: 'application/pdf' });
  if (res.status !== 201) throw new Error(`upload failed: ${res.status}`);
  return (res.body as { upload: { id: string } }).upload.id;
}

/** Quote then confirm; returns the job id. */
export async function placeOrder(
  agent: Agent,
  items: { uploadId: string; copies?: number; pages?: string }[],
  printer = 'any',
): Promise<string> {
  const quote = await agent
    .post('/api/quotes')
    .send({ items: items.map((i) => ({ copies: 1, pages: '', ...i })) });
  if (quote.status !== 201)
    throw new Error(`quote failed: ${quote.status} ${JSON.stringify(quote.body)}`);
  const id = (quote.body as { quote: { id: string } }).quote.id;
  const job = await agent.post(`/api/quotes/${id}/confirm`).send({ printer });
  if (job.status !== 201)
    throw new Error(`confirm failed: ${job.status} ${JSON.stringify(job.body)}`);
  return (job.body as { job: { id: string } }).job.id;
}
