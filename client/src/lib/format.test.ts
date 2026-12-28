import { expect, test } from 'vitest';
import { formatTime } from './format';

test('shows the date only when it is not today', () => {
  expect(formatTime(new Date().toISOString())).toMatch(/^\d{1,2}:\d{2} [ap]m$/i);
  expect(formatTime(new Date(2020, 11, 27, 15, 7).toISOString())).toMatch(/^27 Dec, 3:07 pm$/i);
});
