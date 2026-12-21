import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';
import { toJobDto } from './dto.js';

export const jobsRouter = Router();
jobsRouter.use(requireAuth, requireRole('STUDENT'));

const idSchema = z.uuid();

/** The student's own job id, or 404. Someone else's job looks exactly like a missing one. */
async function ownJobId(req: Request): Promise<string> {
  const id = idSchema.safeParse(req.params.id);
  const job = id.success
    ? await prisma.printJob.findFirst({
        where: { id: id.data, userId: req.user!.id },
        select: { id: true },
      })
    : null;
  if (!job) throw new HttpError(404, 'NOT_FOUND', "We couldn't find that print job.");
  return job.id;
}

/** My prints: newest first. */
jobsRouter.get('/', async (req, res) => {
  const jobs = await prisma.printJob.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    take: 30,
    select: { id: true },
  });
  res.json({ jobs: await Promise.all(jobs.map((j) => toJobDto(j.id))) });
});

jobsRouter.get('/:id', async (req, res) => {
  res.json({ job: await toJobDto(await ownJobId(req)) });
});

/** The student marks their own print as picked up. Only a READY job can be collected. */
jobsRouter.post('/:id/collect', async (req, res) => {
  const id = await ownJobId(req);
  const now = new Date();
  const updated = await prisma.printJob.updateMany({
    where: { id, status: 'READY' },
    data: { status: 'COLLECTED', collectedAt: now },
  });
  if (updated.count === 1) {
    await prisma.auditEvent.create({
      data: {
        jobId: id,
        actorUserId: req.user!.id,
        type: 'JOB_COLLECTED',
        fromStatus: 'READY',
        toStatus: 'COLLECTED',
      },
    });
  } else {
    const job = await prisma.printJob.findUniqueOrThrow({ where: { id } });
    if (job.status !== 'COLLECTED') {
      throw new HttpError(409, 'NOT_READY', "This print isn't ready yet.");
    }
  }
  res.json({ job: await toJobDto(id) });
});
