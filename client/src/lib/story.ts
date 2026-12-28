const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * How far down the landing page's story the reader is: 0 at the first section, 1.5 halfway between
 * the second and third. It rests near each section (`rest`), so the picture is still while people read.
 */
export function storyPosition(centres: number[], middle: number, rest = 0.16) {
  const last = centres.length - 1;
  if (last < 1 || middle <= centres[0]!) return 0;
  if (middle >= centres[last]!) return last;
  let i = 0;
  while (middle > centres[i + 1]!) i++;
  const between = (middle - centres[i]!) / (centres[i + 1]! - centres[i]!);
  return i + smoother(Math.min(1, Math.max(0, (between - rest) / (1 - 2 * rest))));
}
