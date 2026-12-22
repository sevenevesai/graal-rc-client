/**
 * `graal` files keep each script's metadata and can be restored or uploaded to a server; `gs2`
 * files hold only the script text.
 */
export type ScriptExportFormat = 'graal' | 'gs2';

export interface ScriptNames {
  readonly weapons: readonly string[];
  readonly classes: readonly string[];
  readonly npcs: readonly string[];
}
export type ScriptGroup = keyof ScriptNames;
export type ScriptCounts = Record<ScriptGroup, number>;

/** Which server files a backup takes. */
export interface FileSelection {
  readonly folders: readonly string[];
  readonly includeSubfolders: boolean;
  /** Comma-separated, such as `*.nw,*.png`. Empty takes every file. */
  readonly fileTypeFilter: string;
  /** Comma-separated, such as `*.bak,temp/*`. */
  readonly excludePatterns: string;
}

export interface BackupRequest extends FileSelection {
  readonly scripts: ScriptNames;
  readonly scriptExportFormat: ScriptExportFormat;
  readonly outputPath: string;
  readonly createZip: boolean;
}

/** Rough size of a script, for estimates made without downloading anything. */
export const ESTIMATED_SCRIPT_BYTES = 2048;

export type BackupPhase = 'scanning' | 'downloading' | 'archiving' | 'complete' | 'error';

export interface BackupProgress {
  readonly phase: BackupPhase;
  readonly currentFile: string;
  readonly filesCompleted?: number;
  readonly filesTotal?: number;
  readonly bytesCompleted?: number;
  readonly errors?: string[];
}

export interface BackupHistoryEntry {
  readonly id: string;
  readonly timestamp: number;
  readonly serverName: string;
  readonly itemCount: number;
  /** Bytes before compression. */
  readonly size: number;
  readonly path: string;
  readonly duration: number;
}

export type RestorePhase = 'uploading' | 'complete' | 'cancelled';

export interface RestoreProgress {
  readonly phase: RestorePhase;
  readonly message: string;
  readonly current?: number;
  readonly total?: number;
}

export interface ParsedScript {
  readonly name: string;
  readonly script: string;
  /** False when no name could be found, which leaves nothing to restore the script to. */
  readonly isValid: boolean;
  readonly errors: readonly string[];
}

export interface ParsedWeapon extends ParsedScript {
  readonly image: string;
}

/** Metadata of an NPC file. Positions stay text because the file format stores them that way. */
export interface NpcFields {
  readonly scripter: string;
  readonly image: string;
  readonly startLevel: string;
  readonly startX: string;
  readonly startY: string;
  readonly level: string;
  readonly x: string;
  readonly y: string;
  readonly ani: string;
  readonly head: string;
  readonly body: string;
  readonly sword: string;
  readonly shield: string;
}

export interface ParsedNpc extends ParsedScript, NpcFields {
  /** -1 when the file has no usable id, so the server gets the next free one. */
  readonly id: number;
  readonly type: string;
  readonly joinedClasses: readonly string[];
  readonly flags: Readonly<Record<string, string>>;
}

/** Scripts found in a backup archive. */
export interface ScriptArchive {
  readonly weapons: ParsedWeapon[];
  readonly classes: ParsedScript[];
  readonly npcs: ParsedNpc[];
  readonly warnings: string[];
}

export interface ScriptRestoreRequest {
  readonly archivePath: string;
  readonly selected: ScriptNames;
  readonly overwriteExisting: boolean;
}

export interface ScriptRestoreResults {
  readonly success: ScriptCounts;
  readonly skipped: ScriptCounts;
  readonly failed: ScriptCounts;
  readonly errors: string[];
}

export interface ArchiveFolder {
  readonly path: string;
  readonly files: { readonly path: string; readonly name: string; readonly size: number }[];
}

export interface ExcludedFolder {
  readonly path: string;
  readonly reason: string;
  readonly fileCount: number;
}

/** Server files found in a backup archive. */
export interface FileArchive {
  readonly folders: ArchiveFolder[];
  readonly excludedFolders: ExcludedFolder[];
  readonly totalFiles: number;
  readonly totalExcluded: number;
  /** Files that will be uploaded in chunks, which is slower. */
  readonly totalLargeFiles: number;
  readonly warnings: string[];
}

export interface FileRestoreRequest {
  readonly archivePath: string;
  readonly selectedFolders: readonly string[];
  readonly overwriteExisting: boolean;
}

export interface FileRestoreResults {
  readonly uploaded: number;
  readonly skipped: number;
  readonly failed: number;
  readonly errors: string[];
  readonly warnings: string[];
}

/** Server data that is snapshotted automatically whenever it is read or written. */
export type SnapshotArea = 'server-options' | 'server-flags' | 'folder-config' | 'player-props';

export type SnapshotLocation = 'original' | 'latest-read' | 'history';

/** `bin` is the text as received, `json` the parsed form, `txt` one entry per line. */
export type SnapshotFormat = 'txt' | 'json' | 'bin';

export interface SnapshotEntry {
  /** Time of the snapshot and base name of its files; `latest-read` for the rolling one. */
  readonly stamp: string;
  readonly mtime: number;
  /** Size of the JSON file, or of another format when there is none. */
  readonly sizeBytes: number;
  readonly formats: SnapshotFormat[];
}

export interface SnapshotListing {
  /** The first read ever captured. */
  readonly original?: SnapshotEntry;
  readonly latestRead?: SnapshotEntry;
  /** Newest first. */
  readonly history: SnapshotEntry[];
}

export interface SnapshotRequest {
  readonly area: SnapshotArea;
  /** The account, for `player-props`. */
  readonly entity?: string;
  readonly location: SnapshotLocation;
  /** Required unless the location is `latest-read`. */
  readonly stamp?: string;
  readonly format: SnapshotFormat;
}
