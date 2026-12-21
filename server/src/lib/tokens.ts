import { randomInt } from 'node:crypto';

// No 0/O, 1/I/L, 2/Z, 5/S or 8/B: easy to read out at the counter.
const ALPHABET = 'ACDEFGHJKMNPQRTUVWXY34679';

/** A random pickup token like K7P-3QX. Never derived from the student, job or order. */
export function newPickupToken(): string {
  const pick = () => ALPHABET[randomInt(ALPHABET.length)]!;
  return `${pick()}${pick()}${pick()}-${pick()}${pick()}${pick()}`;
}
