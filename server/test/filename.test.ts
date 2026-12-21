import { describe, expect, it } from 'vitest';
import { sanitizeFilename } from '../src/modules/uploads/filename.js';

describe('sanitizeFilename', () => {
  it('drops folders from either kind of path', () => {
    expect(sanitizeFilename('../../etc/passwd.pdf')).toBe('passwd.pdf');
    expect(sanitizeFilename('C:\\Users\\me\\Lab 1.pdf')).toBe('Lab 1.pdf');
  });
  it('removes control and reserved characters', () => {
    expect(sanitizeFilename('a\u0000b<c>"d|e?.pdf')).toBe('abcde.pdf');
  });
  it('falls back to a plain name when nothing is left', () => {
    expect(sanitizeFilename('...')).toBe('document.pdf');
    expect(sanitizeFilename('')).toBe('document.pdf');
  });
  it('shortens very long names but keeps the extension', () => {
    const name = sanitizeFilename(`${'x'.repeat(300)}.pdf`);
    expect(name.length).toBe(120);
    expect(name.endsWith('\u2026.pdf')).toBe(true);
  });
});
