import * as fs from 'node:fs';
import path from 'node:path';
import { perfCount } from '../../../shared/perf/metrics';
import type {
  FailedUpload,
  SyncAreaConfig,
  SyncProgress,
  SyncPull,
  SyncPush,
  SyncResult,
} from '../../../shared/sync';
import { log } from '../../logger';
import type { Connection } from '../../session/state';
import { readWorkspaceConfig, writeWorkspaceConfig } from '../workspace-config';
import { delay } from './async';
import { FolderWatcher } from './folder-watcher';
import { LocalChanges } from './local-changes';
import type { SyncEvents } from './sync-events';
import { emptyResult, failedResult, SyncRun } from './sync-run';

/** Enabling sync again within this time starts the watcher without downloading everything. */
const RECENT_SYNC_MS = 5 * 60 * 1000;
/** Lets file-system events for the files a sync just wrote pass before watching again. */
const WATCHER_START_DELAY_MS = 2000;
const WATCHER_RESTART_DELAY_MS = 5000;

export interface SyncListeners {
  onPull(pull: SyncPull): void;
  onPush(push: SyncPush): void;
}

export interface SyncContext {
  /** Its `nc` stays null until the NPC-Server login finishes, so read it when it is needed. */
  readonly connection: Connection;
  readonly events: SyncEvents;
  readonly listeners: SyncListeners;
}

/**
 * What script sync and file sync have in common. Each keeps its settings in the workspace, watches
 * local folders and uploads edits, and can download everything from the server. The server wins:
 * a download replaces local files that differ, and deleting a local file does nothing on the
 * server. The watcher is off during a download, so the files it writes are not uploaded again.
 */
export abstract class SyncArea<Config extends SyncAreaConfig> {
  protected abstract readonly area: 'scripts' | 'files';
  protected abstract readonly configFile: string;

  protected config: Config | null = null;
  protected readonly localChanges = new LocalChanges((filePath) => void this.upload(filePath));
  private readonly watcher = new FolderWatcher();
  private readonly closing = new AbortController();
  private readonly uploadErrors = new Map<string, string>();
  private currentRefresh: Promise<SyncResult> | null = null;
  private restartTimer: NodeJS.Timeout | undefined;

  constructor(protected readonly context: SyncContext) {}

  abstract emitStatus(): void;
  protected abstract emitProgress(progress: SyncProgress): void;
  /** Whether the connection this kind of sync needs is up. */
  protected abstract isConnected(): boolean;
  protected abstract foldersToWatch(config: Config): string[];
  protected abstract shouldUpload(filePath: string, config: Config): boolean;
  /** Bring local files in line with the server. Records failures of single items in `run`. */
  protected abstract download(config: Config, run: SyncRun): Promise<void>;
  protected abstract describeUpload(filePath: string, config: Config): SyncPush;
  /** Resolves to false when there was nothing to send. */
  protected abstract sendToServer(filePath: string, config: Config): Promise<boolean>;

  getConfig(): Config | null {
    return this.config;
  }

  get isEnabled(): boolean {
    return this.config?.enabled ?? false;
  }

  updateConfig(changes: Partial<Config>): void {
    if (!this.config) return;
    Object.assign(this.config, changes);
    this.saveConfig();
  }

  /** Turn sync on: download from the server unless that just happened, then watch for edits. */
  async enable(): Promise<SyncResult> {
    const { config } = this;
    if (!config) return failedResult('Sync is not configured');
    if (!this.isConnected()) return failedResult('NPC-Server not connected');
    config.enabled = true;
    this.saveConfig();
    if (this.currentRefresh || Date.now() - config.lastSync > RECENT_SYNC_MS) return this.refresh();

    log(`[Sync] The ${this.area} were synced recently, starting the watcher only`);
    await this.startBackgroundWork();
    this.emitStatus();
    return emptyResult();
  }

  disable(): void {
    if (this.config) {
      this.config.enabled = false;
      this.saveConfig();
    }
    this.stopBackgroundWork();
    this.emitStatus();
  }

  /** Continue where the last session stopped, without downloading. Does nothing when running. */
  async resume(): Promise<void> {
    if (!this.isEnabled || this.currentRefresh) return;
    await this.startBackgroundWork();
    this.emitStatus();
  }

  /** Download from the server now, or wait for the download that is already running. */
  refresh(): Promise<SyncResult> {
    this.currentRefresh ??= this.downloadThenWatch().finally(() => {
      this.currentRefresh = null;
    });
    return this.currentRefresh;
  }

  /** Stop for good. The saved `enabled` flag stays, so sync resumes with the next connection. */
  dispose(): void {
    this.closing.abort(new Error('The connection was closed'));
    this.stopBackgroundWork();
  }

  protected async startBackgroundWork(): Promise<void> {
    await this.startWatching();
  }

  protected stopBackgroundWork(): void {
    void this.stopWatching();
  }

  protected loadConfig(
    workspacePath: string,
    defaults: Omit<Config, keyof SyncAreaConfig>,
  ): Config {
    const saved = readWorkspaceConfig(workspacePath, this.configFile) as Partial<Config> | null;
    return {
      enabled: false,
      lastSync: 0,
      totalUploads: 0,
      totalDownloads: 0,
      ...defaults,
      ...saved,
      workspacePath,
      serverName: this.context.connection.server.name,
    } as Config;
  }

  protected saveConfig(): void {
    if (this.config) writeWorkspaceConfig(this.config.workspacePath, this.configFile, this.config);
  }

  protected failedUploads(): FailedUpload[] {
    return [...this.uploadErrors].map(([uploadPath, error]) => ({ path: uploadPath, error }));
  }

  /** Call when the local file matches the server again. */
  protected clearFailedUpload(filePath: string, config: Config): void {
    if (this.uploadErrors.size > 0) {
      this.uploadErrors.delete(this.describeUpload(filePath, config).path);
    }
  }

  protected get isClosed(): boolean {
    return this.closing.signal.aborted;
  }

  protected async startWatching(): Promise<void> {
    const { config } = this;
    if (!config?.enabled || this.isClosed || this.watcher.isActive) return;
    if (!fs.existsSync(config.workspacePath)) {
      log(`[Sync] Workspace folder is missing, not watching: ${config.workspacePath}`);
      return;
    }
    const folders = this.foldersToWatch(config);
    await this.watcher.start(folders, {
      onChange: (filePath) => {
        if (!this.config || !this.shouldUpload(filePath, this.config)) return;
        perfCount('sync.localChange');
        this.localChanges.report(filePath);
      },
      onError: (error) => {
        // Edits that are already waiting for upload stay queued.
        log(`[Sync] The ${this.area} watcher failed and will restart: ${error}`);
        void this.watcher.stop();
        this.restartTimer = setTimeout(() => void this.startWatching(), WATCHER_RESTART_DELAY_MS);
      },
    });
    log(`[Sync] Watching ${folders.length} ${this.area} folder(s)`);
  }

  protected async stopWatching(): Promise<void> {
    clearTimeout(this.restartTimer);
    this.localChanges.cancelPending();
    await this.watcher.stop();
  }

  protected async restartWatching(): Promise<void> {
    if (!this.watcher.isActive) return;
    await this.stopWatching();
    await this.startWatching();
  }

  private async downloadThenWatch(): Promise<SyncResult> {
    const { config } = this;
    if (!config) return failedResult('Sync is not configured');
    if (!this.isConnected()) return failedResult('NPC-Server not connected');

    await this.stopWatching();
    try {
      return await this.run(config);
    } finally {
      if (config.enabled) await delay(WATCHER_START_DELAY_MS);
      await this.startWatching();
      this.emitStatus();
    }
  }

  private async run(config: Config): Promise<SyncResult> {
    log(`[Sync] Downloading ${this.area}`);
    const run = new SyncRun(this.closing.signal, (progress) => this.emitProgress(progress));
    try {
      await this.download(config, run);
      config.lastSync = Date.now();
      config.totalDownloads += run.downloaded;
      this.saveConfig();
      const result = run.complete();
      log(
        `[Sync] Finished ${this.area} in ${result.duration} ms: ${result.downloaded} downloaded, ` +
          `${result.skipped} skipped, ${result.errors.length} failed`,
      );
      this.context.listeners.onPull({ type: this.area, downloaded: result.downloaded });
      return result;
    } catch (error) {
      log(`[Sync] Downloading ${this.area} failed: ${error}`);
      return run.fail(error);
    }
  }

  private async upload(filePath: string): Promise<void> {
    const { config } = this;
    if (!config) return;
    const push = this.describeUpload(filePath, config);
    try {
      if (!(await this.sendToServer(filePath, config))) return;
      this.uploadErrors.delete(push.path);
      config.totalUploads++;
      this.saveConfig();
      log(`[Sync] Uploaded ${push.type} ${push.path}`);
      this.emitStatus();
      this.context.listeners.onPush(push);
    } catch (error) {
      log(`[Sync] Uploading ${push.type} ${path.basename(filePath)} failed: ${error}`);
      this.localChanges.forget(filePath);
      this.uploadErrors.set(push.path, error instanceof Error ? error.message : String(error));
      this.emitStatus();
    }
  }
}
