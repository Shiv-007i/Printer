import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { buildSamplePdf, type SampleDoc } from './sample-pdf.js';

/**
 * Writes fake PDFs for trying the app by hand. Run with: npm run samples -w server
 *   prisma/sample-pdfs/              good files of different lengths and shapes
 *   prisma/sample-pdfs/should-fail/  files the upload must turn away, one per error message
 */
const outDir = fileURLToPath(new URL('../prisma/sample-pdfs/', import.meta.url));
const failDir = path.join(outDir, 'should-fail');

const samples: (SampleDoc & { file: string })[] = [
  {
    file: 'english-essay-1-page.pdf',
    title: 'English Essay',
    subject: 'Communication Skills',
    pages: 1,
  },
  {
    file: 'dbms-assignment-3.pdf',
    title: 'DBMS Assignment 3',
    subject: 'Database Systems',
    pages: 3,
  },
  {
    file: 'physics-lab-record.pdf',
    title: 'Physics Lab Record',
    subject: 'Engineering Physics',
    pages: 7,
  },
  {
    file: 'maths-notes-unit-2.pdf',
    title: 'Maths Notes: Unit 2',
    subject: 'Engineering Mathematics',
    pages: 12,
  },
  {
    file: 'circuit-diagrams-landscape.pdf',
    title: 'Circuit Diagrams',
    subject: 'Basic Electronics',
    pages: 5,
    landscape: true,
  },
  {
    file: 'os-question-bank.pdf',
    title: 'OS Question Bank',
    subject: 'Operating Systems',
    pages: 25,
  },
  {
    file: 'mini-project-report.pdf',
    title: 'Mini Project Report',
    subject: 'Software Engineering',
    pages: 48,
  },
];

async function blankPdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([595.28, 841.89]);
  return doc.save({ addDefaultPage: false });
}

async function lockedPdf() {
  // Marks the file as encrypted, the way a password-protected PDF is.
  const text = Buffer.from(
    await buildSamplePdf({ title: 'Locked File', subject: 'Test', pages: 1 }).then((bytes) =>
      PDFDocument.load(bytes).then((d) => d.save({ useObjectStreams: false })),
    ),
  ).toString('latin1');
  return Buffer.from(
    text.replace('/Root', '/Encrypt << /Filter /Standard /V 1 /R 2 >>\n/Root'),
    'latin1',
  );
}

const failing: { file: string; why: string; bytes: () => Promise<Uint8Array> }[] = [
  { file: 'password-protected.pdf', why: 'password-protected', bytes: lockedPdf },
  {
    file: 'damaged.pdf',
    why: 'damaged / cut off',
    bytes: async () => Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R\n'),
  },
  {
    file: 'not-really-a-pdf.pdf',
    why: 'a text file renamed to .pdf',
    bytes: async () => Buffer.from('These are my notes, saved as text and renamed to .pdf.\n'),
  },
  { file: 'too-many-pages-301.pdf', why: 'over the 300-page limit', bytes: () => blankPdf(301) },
];

await mkdir(failDir, { recursive: true });
for (const s of samples) {
  await writeFile(path.join(outDir, s.file), await buildSamplePdf(s));
  console.log(`ok    ${s.file}: ${s.pages} pages${s.landscape ? ', landscape' : ''}`);
}
for (const f of failing) {
  await writeFile(path.join(failDir, f.file), await f.bytes());
  console.log(`fail  should-fail/${f.file}: ${f.why}`);
}
