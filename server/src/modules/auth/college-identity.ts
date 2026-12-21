import { prisma } from '../../lib/prisma.js';

export type VerifyStudentResult =
  { ok: true; name: string; department?: string } | { ok: false; reason: 'NOT_FOUND' | 'MISMATCH' };

/** Checks a student against the college's records. Swap the implementation for real SSO later. */
export interface CollegeIdentityProvider {
  verifyStudent(input: { rollNumber: string; email: string }): Promise<VerifyStudentResult>;
}

/** Demo implementation: reads the seeded college_directory table. */
export class MockDirectoryProvider implements CollegeIdentityProvider {
  async verifyStudent(input: { rollNumber: string; email: string }): Promise<VerifyStudentResult> {
    const entry = await prisma.collegeDirectory.findUnique({
      where: { rollNumber: input.rollNumber },
    });
    if (!entry) return { ok: false, reason: 'NOT_FOUND' };
    if (entry.email !== input.email) return { ok: false, reason: 'MISMATCH' };
    return { ok: true, name: entry.name, department: entry.department };
  }
}

export const collegeIdentity: CollegeIdentityProvider = new MockDirectoryProvider();
