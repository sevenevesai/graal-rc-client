/**
 * Shared storage for raw-packet debug captures. Each capture is the packet bytes (`.bin`) plus a
 * readable `.json`, so a parser bug can be reproduced offline without reconnecting to a server.
 * Layout: `<userData>/debug/<area>/<server>/<name>-<timestamp>.{bin,json}`.
 *
 * Failures are logged and swallowed: a capture must never interfere with the user's workflow.
 */
import { app, shell } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { log } from '../logger';

/** Characters that are invalid in file names on some platform, plus control characters. */
// eslint-disable-next-line no-control-regex
const UNSAFE_FILE_CHARS = /[<>:"/\\|?*\x00-\x1f]/g;

function sanitize(name: string): string {
  return name.replace(UNSAFE_FILE_CHARS, '_').trim() || 'unknown';
}

function timestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function captureRoot(area: string): string {
  return path.join(app.getPath('userData'), 'debug', area);
}

export async function saveCapture(options: {
  area: string;
  serverName: string;
  /** Prefix for the file name; the timestamp follows. */
  label?: string;
  raw: Buffer;
  details: Record<string, unknown>;
}): Promise<void> {
  const { area, serverName, label, raw, details } = options;
  try {
    const dir = path.join(captureRoot(area), sanitize(serverName));
    await fs.mkdir(dir, { recursive: true });
    const stamp = timestamp();
    const base = path.join(dir, label ? `${sanitize(label)}-${stamp}` : stamp);
    await fs.writeFile(`${base}.bin`, raw);
    const summary = { capturedAt: new Date().toISOString(), serverName, rawByteLength: raw.length };
    await fs.writeFile(`${base}.json`, JSON.stringify({ ...summary, ...details }, null, 2));
  } catch (error) {
    log(`[Capture] Could not save a ${area} capture: ${error}`);
  }
}

export async function openCaptureRoot(area: string): Promise<{
  success: boolean;
  path: string;
  error?: string;
}> {
  const dir = captureRoot(area);
  try {
    await fs.mkdir(dir, { recursive: true });
    const error = await shell.openPath(dir);
    return error ? { success: false, path: dir, error } : { success: true, path: dir };
  } catch (error) {
    return { success: false, path: '', error: String(error) };
  }
}
