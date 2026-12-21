import path from 'node:path';

/**
 * A display-only version of the student's filename: no folders, no control characters, a sane
 * length. It is never used as a path; React escapes it again when shown.
 */
export function sanitizeFilename(original: string): string {
  const base = path.win32.basename(path.posix.basename(original));
  const cleaned = base
    .normalize('NFC')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const name = cleaned === '' || /^\.+$/.test(cleaned) ? 'document.pdf' : cleaned;
  if (name.length <= 120) return name;
  const ext = path.extname(name).slice(0, 10);
  return `${name.slice(0, 120 - ext.length - 1)}\u2026${ext}`;
}
