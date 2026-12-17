import { describe, expect, it } from 'vitest';
import { parseConfig } from '../src/config.js';

const valid = {
  APP_BASE_URL: 'http://localhost:5173',
  API_BASE_URL: 'http://localhost:5000',
  DATABASE_URL: 'postgresql://localhost/x',
  SESSION_SECRET: 'replace-with-a-long-random-string',
  MOCK_WEBHOOK_SECRET: 'replace-me',
};

describe('parseConfig', () => {
  it('applies the documented defaults', () => {
    expect(parseConfig(valid)).toMatchObject({ PORT: 5000, MAX_UPLOAD_MB: 25, MAX_COPIES: 50 });
  });

  it('names a missing variable', () => {
    expect(() => parseConfig({ ...valid, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
  });

  it('does not leak a rejected secret', () => {
    expect(() => parseConfig({ ...valid, SESSION_SECRET: 'tooshort' })).toThrow(
      expect.not.objectContaining({ message: expect.stringContaining('tooshort') }),
    );
  });

  it('refuses placeholder secrets in production', () => {
    expect(() => parseConfig({ ...valid, NODE_ENV: 'production' })).toThrow(/SESSION_SECRET/);
  });
});
