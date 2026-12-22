/** Script kinds, named after the workspace folder each one syncs to. */
export const ScriptType = {
  Weapon: 'weapons',
  Class: 'classes',
  NPC: 'npcs',
} as const;
export type ScriptType = (typeof ScriptType)[keyof typeof ScriptType];

/** Settings and running totals that script sync and file sync both store in the workspace. */
export interface SyncAreaConfig {
  workspacePath: string;
  serverName: string;
  enabled: boolean;
  /** Epoch milliseconds, 0 before the first sync. */
  lastSync: number;
  totalUploads: number;
  totalDownloads: number;
}

export interface ScriptsConfig extends SyncAreaConfig {
  enablePolling: boolean;
  pollIntervalMinutes: number;
  scriptsCount: number;
  /** Skip scripts the account's folder rights don't cover instead of requesting them (default on). */
  respectFolderRights?: boolean;
  /** Scripts the server answered with "No read rights", so later syncs don't re-request them. */
  noReadAccess?: NoReadAccessRecord;
}

/** Rights are per account: a record written under one login is ignored under another. */
export type NoReadAccessRecord = { account: string } & Record<ScriptType, string[]>;

export interface NoAccessScript {
  readonly type: ScriptType;
  readonly name: string;
  /** 'rights' = excluded by folder-rights rules; 'server' = the server denied a request. */
  readonly source: 'rights' | 'server';
}

/** Files have no polling: scanning large folders on a timer would overload the server. */
export interface FilesConfig extends SyncAreaConfig {
  /** Top-level server folders. */
  selectedFolders: string[];
  /** Subfolders left out, as server paths such as `levels/old`. */
  excludedFolders: string[];
  filesCount: number;
}

export interface SyncResult {
  success: boolean;
  downloaded: number;
  skipped: number;
  errors: string[];
  /** Downloads that needed more than one attempt. */
  retried: number;
  /** Milliseconds. */
  duration: number;
}

export interface SyncProgress {
  phase: 'running' | 'complete' | 'error';
  /** What the sync is working on, such as `Weapons` or a folder. */
  step: string;
  currentItem: string;
  itemsCompleted: number;
  /** 0 until the sync has counted what there is to do. */
  itemsTotal: number;
  downloaded: number;
  skipped: number;
  errors: number;
}

/** A local change that did not reach the server. It is retried when the file is saved again. */
export interface FailedUpload {
  readonly path: string;
  readonly error: string;
}

interface SyncAreaStatus {
  enabled: boolean;
  lastSync: number;
  totalUploads: number;
  totalDownloads: number;
  failedUploads: FailedUpload[];
}

export interface ScriptsStatus extends SyncAreaStatus {
  /** Epoch milliseconds, 0 while polling is off. */
  nextPoll: number;
  scriptsCount: number;
  noAccess: NoAccessScript[];
}

export interface FilesStatus extends SyncAreaStatus {
  foldersCount: number;
  filesCount: number;
}

/** Everything the sync service reports while it works. */
export type SyncEvent =
  | { type: 'scripts-status'; data: ScriptsStatus }
  | { type: 'files-status'; data: FilesStatus }
  | { type: 'scripts-progress'; data: SyncProgress }
  | { type: 'files-progress'; data: SyncProgress };

/** A finished download from the server. */
export interface SyncPull {
  readonly type: 'scripts' | 'files';
  readonly downloaded: number;
}

/** One local change that reached the server. */
export interface SyncPush {
  readonly type: 'script' | 'file';
  /** Relative to the workspace, such as `weapons/Example`. */
  readonly path: string;
}
