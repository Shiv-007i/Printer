import { PDFDocument } from 'pdf-lib';

/** A minimal valid PDF with the given number of blank A4 pages. */
export async function makePdf(pages: number): Promise<Buffer> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([595.28, 841.89]);
  return Buffer.from(await doc.save({ addDefaultPage: false }));
}

/** A PDF whose trailer says it is encrypted, as a password-protected file's would. */
export async function makeEncryptedPdf(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.addPage();
  const text = Buffer.from(await doc.save({ useObjectStreams: false })).toString('latin1');
  return Buffer.from(
    text.replace('/Root', '/Encrypt << /Filter /Standard /V 1 /R 2 >>\n/Root'),
    'latin1',
  );
}
