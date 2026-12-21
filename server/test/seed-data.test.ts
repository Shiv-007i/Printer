import { describe, expect, it } from 'vitest';
import { buildDirectory, COLLEGE_EMAIL_DOMAIN } from '../prisma/seed-data.js';

describe('demo college directory', () => {
  const students = buildDirectory();
  const unique = (values: string[]) => new Set(values).size;

  it('has 80 students with unique roll numbers, emails and names', () => {
    expect(students).toHaveLength(80);
    expect(unique(students.map((s) => s.rollNumber))).toBe(80);
    expect(unique(students.map((s) => s.email))).toBe(80);
    expect(unique(students.map((s) => s.name))).toBe(80);
  });

  it('uses the roll number as the college email', () => {
    for (const s of students) {
      expect(s.email).toBe(`${s.rollNumber.toLowerCase()}@${COLLEGE_EMAIL_DOMAIN}`);
      expect(s.rollNumber).toMatch(/^22(CS|EC|ME|CE)\d{3}$/);
    }
  });

  it('keeps 10 students without an account for the live sign-up demo', () => {
    expect(students.filter((s) => !s.hasAccount)).toHaveLength(10);
  });
});
