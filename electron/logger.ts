import * as fs from 'fs';
import * as path from 'path';

let logStream: fs.WriteStream | null = null;

/** Append log output to `graal-rc.log` in `logDir`. Before this runs, `log` only prints. */
export function initLogger(logDir: string): void {
  const logPath = path.join(logDir, 'graal-rc.log');
  logStream = fs.createWriteStream(logPath, { flags: 'a' });
  log(`[Logger] Writing to ${logPath}`);
}

export function log(message: string): void {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  logStream?.write(`${line}\n`);
}
