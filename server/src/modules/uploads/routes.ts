import type { Upload } from '@campusprint/shared';
import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { config } from '../../config.js';
import type { Upload as UploadRow } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { deleteFile, fileExists, saveFile, storagePath } from '../../lib/storage.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';
import { inspectPdf } from '../pdf/inspect.js';
import { sanitizeFilename } from './filename.js';

export const uploadsRouter = Router();
uploadsRouter.use(requireAuth, requireRole('STUDENT'));

const receive = multer({
  storage: multer.memoryStorage(),
  // Browsers send file names as UTF-8; the default (latin1) garbles names like हिंदी.pdf.
  defParamCharset: 'utf8',
  limits: { fileSize: config.MAX_UPLOAD_MB * 1024 * 1024, files: 1, fields: 0, parts: 1 },
}).single('file');

/** Runs multer and turns its errors into the standard error shape. */
function receiveFile(req: Request, res: Response): Promise<Express.Multer.File> {
  return new Promise((resolve, reject) => {
    receive(req, res, (error: unknown) => {
      if (error instanceof multer.MulterError) {
        return reject(
          error.code === 'LIMIT_FILE_SIZE'
            ? new HttpError(
                413,
                'FILE_TOO_LARGE',
                `This file is over ${config.MAX_UPLOAD_MB} MB. Upload a smaller PDF.`,
              )
            : new HttpError(400, 'BAD_UPLOAD', 'Upload one PDF at a time.'),
        );
      }
      if (error) return reject(error);
      if (!req.file) return reject(new HttpError(400, 'NO_FILE', 'Choose a PDF to upload.'));
      resolve(req.file);
    });
  });
}

export function toUploadDto(u: UploadRow): Upload {
  const expired = u.status === 'STAGED' && u.expiresAt <= new Date();
  return {
    id: u.id,
    originalFilename: u.originalFilename,
    sizeBytes: u.sizeBytes,
    pageCount: u.pageCount,
    status: expired ? 'EXPIRED' : u.status,
    expiresAt: u.expiresAt.toISOString(),
  };
}

const idSchema = z.uuid();

/** The student's own upload, or 404. Someone else's upload looks exactly like a missing one. */
export async function findOwnUpload(req: Request): Promise<UploadRow> {
  const id = idSchema.safeParse(req.params.id);
  const upload = id.success
    ? await prisma.upload.findFirst({ where: { id: id.data, userId: req.user!.id } })
    : null;
  if (!upload) throw new HttpError(404, 'NOT_FOUND', "We couldn't find that upload.");
  return upload;
}

uploadsRouter.post('/', async (req, res) => {
  const file = await receiveFile(req, res);
  const { pageCount } = await inspectPdf(file.buffer);

  const storageKey = await saveFile('staged', file.buffer);
  try {
    const upload = await prisma.upload.create({
      data: {
        userId: req.user!.id,
        originalFilename: sanitizeFilename(file.originalname),
        storageKey,
        sizeBytes: file.size,
        pageCount,
        expiresAt: new Date(Date.now() + config.STAGED_FILE_TTL_MINUTES * 60_000),
      },
    });
    res.status(201).json({ upload: toUploadDto(upload) });
  } catch (error) {
    await deleteFile('staged', storageKey);
    throw error;
  }
});

uploadsRouter.get('/:id', async (req, res) => {
  res.json({ upload: toUploadDto(await findOwnUpload(req)) });
});

/** The staged PDF, for the student's own preview only. */
uploadsRouter.get('/:id/file', async (req, res) => {
  const upload = await findOwnUpload(req);
  const usable = toUploadDto(upload).status;
  if (
    (usable !== 'STAGED' && usable !== 'USED') ||
    !(await fileExists('staged', upload.storageKey))
  ) {
    throw new HttpError(410, 'FILE_GONE', 'This upload has expired. Upload the PDF again.');
  }
  res.set({
    'Content-Type': 'application/pdf',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(upload.originalFilename)}`,
  });
  res.sendFile(storagePath('staged', upload.storageKey));
});
