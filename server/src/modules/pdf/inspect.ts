import { PDFDocument } from 'pdf-lib';
import { config } from '../../config.js';
import { HttpError } from '../../middleware/errors.js';

const PDF_MAGIC = Buffer.from('%PDF-');

/**
 * Checks an uploaded file really is a printable PDF and returns its page count.
 * Order matters: the cheap byte check runs before the full parse.
 */
export async function inspectPdf(bytes: Buffer): Promise<{ pageCount: number }> {
  if (bytes.length < PDF_MAGIC.length || !bytes.subarray(0, PDF_MAGIC.length).equals(PDF_MAGIC)) {
    throw new HttpError(
      422,
      'NOT_A_PDF',
      "This file isn't a PDF. Save or export it as a PDF and try again.",
    );
  }

  let doc: PDFDocument;
  try {
    // Loaded with ignoreEncryption only so we can ask isEncrypted below; pdf-lib's own
    // EncryptedPDFError can't be matched with instanceof.
    doc = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
  } catch {
    throw new HttpError(
      422,
      'PDF_UNREADABLE',
      "This PDF looks damaged and can't be opened. Try exporting it again.",
    );
  }

  if (doc.isEncrypted) {
    throw new HttpError(
      422,
      'PDF_PROTECTED',
      'This PDF is password-protected. Remove the password and upload it again.',
    );
  }

  let pageCount: number;
  try {
    pageCount = doc.getPageCount();
  } catch {
    throw new HttpError(
      422,
      'PDF_UNREADABLE',
      "This PDF looks damaged and can't be opened. Try exporting it again.",
    );
  }
  if (pageCount === 0) {
    throw new HttpError(422, 'PDF_EMPTY', 'This PDF has no pages.');
  }
  if (pageCount > config.MAX_PDF_PAGES) {
    throw new HttpError(
      422,
      'PDF_TOO_MANY_PAGES',
      `This PDF has ${pageCount} pages. The limit is ${config.MAX_PDF_PAGES}; split it into smaller PDFs.`,
    );
  }
  return { pageCount };
}
