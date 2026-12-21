import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

/**
 * Private PDF storage on local disk. Files are named by random UUID only, never by anything the
 * student typed, and are never served from a static folder: routes stream them after checking access.
 */
const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
export const storageRoot = path.resolve(repoRoot, config.UPLOAD_DIR);

export type StorageArea = 'staged' | 'final';

const KEY_PATTERN = /^[0-9a-f-]{36}\.pdf$/;

/** Absolute path for a storage key. Refuses anything that isn't one of our generated names. */
export function storagePath(area: StorageArea, key: string): string {
  if (!KEY_PATTERN.test(key)) throw new Error('Invalid storage key');
  return path.join(storageRoot, area, key);
}

/** Writes bytes under a new random key. Written to a temp name first so a crash never leaves half a file. */
export async function saveFile(area: StorageArea, bytes: Uint8Array): Promise<string> {
  const key = `${randomUUID()}.pdf`;
  const target = storagePath(area, key);
  await mkdir(path.dirname(target), { recursive: true });
  const temp = `${target}.part`;
  await writeFile(temp, bytes, { flag: 'wx' });
  await rename(temp, target);
  return key;
}

export async function fileExists(area: StorageArea, key: string): Promise<boolean> {
  try {
    return (await stat(storagePath(area, key))).isFile();
  } catch {
    return false;
  }
}

export async function deleteFile(area: StorageArea, key: string): Promise<void> {
  await rm(storagePath(area, key), { force: true });
}
