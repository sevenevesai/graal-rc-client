import type { BackupPhase, BackupProgress } from '../../shared/backup';
import type { Connection } from '../session/state';
import { isAlive } from './connection';

/** Files between progress reports, which keeps large backups from flooding the renderer. */
const REPORT_INTERVAL_FILES = 10;

/** A failure whose message is shown to the user as is, without the default "Error: " prefix. */
export class BackupStopped extends Error {
  override toString(): string {
    return this.message;
  }
}

/** Counters and stop conditions that the concurrent downloads of one backup share. */
export class BackupRun {
  totalFiles = 0;
  completedFiles = 0;
  totalBytes = 0;

  constructor(
    readonly connection: Connection,
    readonly signal: AbortSignal,
    private readonly send: (progress: BackupProgress) => void,
  ) {}

  /** The user cancelled or the connection dropped, so no further request may start. */
  isStopped(): boolean {
    return this.signal.aborted || !isAlive(this.connection);
  }

  report(phase: BackupPhase, currentFile: string): void {
    this.send({
      phase,
      currentFile,
      filesCompleted: this.completedFiles,
      filesTotal: this.totalFiles,
      bytesCompleted: this.totalBytes,
    });
  }

  /** Report a finished download, if one is due. */
  reportDownload(description: string): void {
    const isDue = this.completedFiles % REPORT_INTERVAL_FILES === 0;
    if (isDue || this.completedFiles === this.totalFiles) this.report('downloading', description);
  }
}
