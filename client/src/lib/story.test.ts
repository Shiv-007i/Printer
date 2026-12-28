import { expect, test } from 'vitest';
import { storyPosition } from './story';

const centres = [400, 1400, 2400];

test('stays inside the story at both ends', () => {
  expect(storyPosition(centres, 0)).toBe(0);
  expect(storyPosition(centres, 9999)).toBe(2);
  expect(storyPosition([], 100)).toBe(0);
});

test('rests at each section and moves in between', () => {
  expect(storyPosition(centres, 1300)).toBe(1);
  expect(storyPosition(centres, 1400)).toBe(1);
  expect(storyPosition(centres, 1500)).toBe(1);
  expect(storyPosition(centres, 1900)).toBeCloseTo(1.5);
});
