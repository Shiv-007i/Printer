import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

const A4: [number, number] = [595.28, 841.89];
const A4_LANDSCAPE: [number, number] = [841.89, 595.28];
const INK = rgb(0.08, 0.13, 0.25);
const COLOURS = [
  rgb(0.74, 0.07, 0.35),
  rgb(0.1, 0.45, 0.8),
  rgb(0.95, 0.6, 0.1),
  rgb(0.2, 0.6, 0.35),
];

export interface SampleDoc {
  title: string;
  subject: string;
  pages: number;
  /** Wide pages, like circuit diagrams or slides. */
  landscape?: boolean;
}

/**
 * A made-up course document: a coloured heading, body text, and a small coloured chart on every
 * other page, so the black & white preview visibly changes it. No real student content.
 */
export async function buildSamplePdf({
  title,
  subject,
  pages,
  landscape,
}: SampleDoc): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setProducer('CampusPrint sample generator');
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  for (let n = 1; n <= pages; n++) {
    const page = doc.addPage(landscape ? A4_LANDSCAPE : A4);
    const { width, height } = page.getSize();
    const accent = COLOURS[n % COLOURS.length]!;

    page.drawRectangle({ x: 0, y: height - 90, width, height: 90, color: accent });
    page.drawText(title, { x: 50, y: height - 55, size: 22, font: bold, color: rgb(1, 1, 1) });
    page.drawText(`${subject} \u00B7 XYZ College`, {
      x: 50,
      y: height - 78,
      size: 11,
      font: regular,
      color: rgb(1, 1, 1),
    });

    page.drawText(`Section ${n}`, { x: 50, y: height - 140, size: 18, font: bold, color: INK });
    let y = height - 175;
    for (let line = 0; line < (landscape ? 6 : 14); line++) {
      const words = 8 + ((n * 7 + line * 3) % 6);
      const text = Array.from(
        { length: words },
        (_, w) =>
          ['sample', 'text', 'for', 'the', 'print', 'preview', 'demo', 'only'][(w + line + n) % 8],
      ).join(' ');
      page.drawText(text, { x: 50, y, size: 12, font: regular, color: INK });
      y -= 20;
    }

    if (n % 2 === 1) {
      const base = Math.max(y - 200, 60);
      page.drawText('Results', { x: 50, y: y - 20, size: 13, font: bold, color: INK });
      [0.45, 0.8, 0.6, 0.95].forEach((v, i) => {
        page.drawRectangle({
          x: 70 + i * 110,
          y: base,
          width: 70,
          height: 150 * v,
          color: COLOURS[i]!,
        });
      });
      page.drawLine({
        start: { x: 55, y: base },
        end: { x: width - 55, y: base },
        thickness: 1,
        color: INK,
      });
    }

    page.drawText(`Page ${n} of ${pages}`, {
      x: width / 2 - 30,
      y: 30,
      size: 10,
      font: regular,
      color: INK,
    });
  }
  return doc.save();
}
