import * as fs from 'node:fs';
import path from 'node:path';
import { perfSpan } from '../../../shared/perf/metrics';
import {
  ScriptType,
  type NoAccessScript,
  type ScriptsConfig,
  type ScriptsStatus,
  type SyncProgress,
  type SyncPush,
  type SyncResult,
} from '../../../shared/sync';
import { lintGS2 } from '../../../src/editor/gs2/gs2-linter';
import { log } from '../../logger';
import type { NCClient } from '../../protocol/client/nc-client';
import { hasWorkspaceConfig } from '../workspace-config';
import { forEachConcurrent, withRetries, withTimeout } from './async';
import { deniedScripts, partitionByReadAccess, rememberDenied } from './read-access';
import { normalizeLineBreaks, parseScriptPath, SCRIPT_TYPES, scriptPath } from './script-files';
import { SyncArea } from './sync-area';
import type { SyncRun } from './sync-run';

const DEFAULT_POLL_INTERVAL_MINUTES = 15;
const CONCURRENT_DOWNLOADS = 15;
const FETCH_TIMEOUT_MS = 10_000;

const TYPE_LABELS: Record<ScriptType, string> = {
  [ScriptType.Weapon]: 'Weapons',
  [ScriptType.Class]: 'Classes',
  [ScriptType.NPC]: 'NPCs',
};

/** Keeps `weapons/`, `classes/` and `npcs/` in the workspace in step with the NPC-Server. */
export class ScriptSync extends SyncArea<ScriptsConfig> {
  protected readonly area = 'scripts';
  protected readonly configFile = 'scripts-config.json';

  private pollTimer: NodeJS.Timeout | null = null;
  private pollStartedAt = 0;
  private noAccess: NoAccessScript[] = [];

  /** Load the settings of a workspace that was used before, if script sync was set up in it. */
  restore(workspacePath: string): void {
    if (this.config?.workspacePath === workspacePath) return;
    if (hasWorkspaceConfig(workspacePath, this.configFile)) this.setup(workspacePath);
  }

  setup(workspacePath: string): void {
    this.config = this.loadConfig(workspacePath, {
      enablePolling: true,
      pollIntervalMinutes: DEFAULT_POLL_INTERVAL_MINUTES,
      scriptsCount: 0,
    });
    this.saveConfig();
  }

  override updateConfig(changes: Partial<ScriptsConfig>): void {
    super.updateConfig(changes);
    if (changes.pollIntervalMinutes !== undefined || changes.enablePolling !== undefined) {
      this.stopPolling();
      if (this.isEnabled) this.startPolling();
    }
  }

  override async refresh(): Promise<SyncResult> {
    this.stopPolling();
    try {
      return await super.refresh();
    } finally {
      if (this.isEnabled) this.startPolling();
      this.emitStatus();
    }
  }

  /** Download again after the account's rights changed, including scripts denied earlier. */
  async recheckAccess(): Promise<SyncResult> {
    this.context.connection.rc.forgetAccountFolderRightRules();
    this.updateConfig({ noReadAccess: undefined });
    return this.refresh();
  }

  getStatus(): ScriptsStatus {
    const { config } = this;
    return {
      enabled: config?.enabled ?? false,
      lastSync: config?.lastSync ?? 0,
      nextPoll: config && this.pollTimer ? this.pollStartedAt + pollIntervalMs(config) : 0,
      scriptsCount: config?.scriptsCount ?? 0,
      totalUploads: config?.totalUploads ?? 0,
      totalDownloads: config?.totalDownloads ?? 0,
      noAccess: this.noAccess,
      failedUploads: this.failedUploads(),
    };
  }

  emitStatus(): void {
    this.context.events.emit({ type: 'scripts-status', data: this.getStatus() });
  }

  protected emitProgress(progress: SyncProgress): void {
    this.context.events.emit({ type: 'scripts-progress', data: progress });
  }

  protected isConnected(): boolean {
    return this.context.connection.nc !== null;
  }

  protected override async startBackgroundWork(): Promise<void> {
    this.startPolling();
    await super.startBackgroundWork();
  }

  protected override stopBackgroundWork(): void {
    this.stopPolling();
    super.stopBackgroundWork();
  }

  protected foldersToWatch({ workspacePath }: ScriptsConfig): string[] {
    // A folder has to exist to be watched, also while there is no script of its type yet.
    return createScriptFolders(workspacePath);
  }

  protected shouldUpload(filePath: string, { workspacePath }: ScriptsConfig): boolean {
    return parseScriptPath(workspacePath, filePath) !== null;
  }

  protected describeUpload(filePath: string, { workspacePath }: ScriptsConfig): SyncPush {
    const script = parseScriptPath(workspacePath, filePath);
    return { type: 'script', path: script ? `${script.type}/${script.name}` : filePath };
  }

  protected async sendToServer(filePath: string, { workspacePath }: ScriptsConfig) {
    const { nc } = this.context.connection;
    if (!nc) throw new Error('NPC-Server not connected');
    const script = parseScriptPath(workspacePath, filePath);
    const content = await fs.promises.readFile(filePath, 'utf-8');
    // An empty local file never wipes a script on the server.
    if (!script || !content.trim()) return false;

    const { errorCount } = lintGS2(content);
    if (errorCount > 0) log(`[Sync] ${script.type}/${script.name} has ${errorCount} lint error(s)`);
    await updateScript(nc, script.type, script.name, content.replace(/\r\n?/g, '\n'));
    return true;
  }

  protected async download(config: ScriptsConfig, run: SyncRun): Promise<void> {
    const { nc, rc, account } = this.context.connection;
    if (!nc) throw new Error('NPC-Server not connected');
    createScriptFolders(config.workspacePath);

    run.update({ step: 'Counting...' });
    const names: Record<ScriptType, string[]> = {
      [ScriptType.Weapon]: await nc.getWeaponList(true),
      [ScriptType.Class]: nc.getClassList(),
      [ScriptType.NPC]: nc.getNpcList().map((npc) => npc.getName()),
    };
    const rules =
      config.respectFolderRights === false ? null : await rc.getAccountFolderRightRules(account);
    const batches = SCRIPT_TYPES.map((type) => ({
      type,
      ...partitionByReadAccess(type, names[type], {
        denied: deniedScripts(config, account, type),
        rules,
      }),
    }));
    this.noAccess = batches.flatMap((batch) => batch.noAccess);
    if (this.noAccess.length > 0) {
      log(`[Sync] Skipping ${this.noAccess.length} scripts without read access`);
    }

    config.scriptsCount = batches.reduce((total, { readable }) => total + readable.length, 0);
    run.update({ itemsTotal: config.scriptsCount });
    for (const { type, readable } of batches) {
      run.update({ step: TYPE_LABELS[type] });
      const endSpan = perfSpan(`sync.download.${type}`, `${readable.length} scripts`);
      await forEachConcurrent(readable, CONCURRENT_DOWNLOADS, (name) =>
        this.downloadScript(nc, config, run, type, name),
      );
      endSpan();
    }
  }

  private async downloadScript(
    nc: NCClient,
    config: ScriptsConfig,
    run: SyncRun,
    type: ScriptType,
    name: string,
  ): Promise<void> {
    run.startItem(name);
    if (!name.trim()) {
      run.recordSkip();
      return;
    }
    try {
      const { value: changed, retries } = await withRetries(
        () => this.updateLocalScript(nc, config, type, name),
        // Asking again would get the same answer, and another line in RC chat.
        (error) => !isReadDenial(error) && !String(error).includes('Timeout'),
      );
      if (changed) run.recordDownload(retries);
      else run.recordSkip();
    } catch (error) {
      run.recordError(`${type}/${name}`, error);
      if (isReadDenial(error)) {
        rememberDenied(config, this.context.connection.account, type, name);
        this.noAccess.push({ type, name, source: 'server' });
      }
    }
  }

  /** Resolves to whether the local file had to change. */
  private async updateLocalScript(
    nc: NCClient,
    config: ScriptsConfig,
    type: ScriptType,
    name: string,
  ): Promise<boolean> {
    // The server may leave a request for an unreadable script unanswered.
    const response = await withTimeout(
      fetchScript(nc, type, name),
      FETCH_TIMEOUT_MS,
      'Timeout (no read rights?)',
    );
    const script = normalizeLineBreaks(response);
    const filePath = scriptPath(config.workspacePath, type, name);

    // Asynchronous on purpose. A full sync opens thousands of files, and opening them
    // synchronously freezes the app while an antivirus scans each one.
    const local = await readTextIfExists(filePath);
    const isCurrent = local !== null && normalizeLineBreaks(local) === script;
    if (!isCurrent) await this.writeScript(filePath, script);
    this.clearFailedUpload(filePath, config);
    return !isCurrent;
  }

  private async writeScript(filePath: string, script: string): Promise<void> {
    // Written under another name first, so that a crash cannot leave half a script behind.
    const temporaryPath = `${filePath}.sync-tmp`;
    await fs.promises.writeFile(temporaryPath, script, 'utf-8');
    await fs.promises.rename(temporaryPath, filePath);
    this.localChanges.markDownloaded(filePath, script);
  }

  private startPolling(): void {
    if (this.pollTimer || this.isClosed || !this.config?.enablePolling) return;
    this.pollStartedAt = Date.now();
    this.pollTimer = setInterval(() => {
      this.pollStartedAt = Date.now();
      // Compares every script, because the server does not announce changed ones.
      void super.refresh();
    }, pollIntervalMs(this.config));
  }

  private stopPolling(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = null;
  }
}

function createScriptFolders(workspacePath: string): string[] {
  const folders = SCRIPT_TYPES.map((type) => path.join(workspacePath, type));
  for (const folder of folders) fs.mkdirSync(folder, { recursive: true });
  return folders;
}

/** At least a minute: the input for it can be emptied, which saves 0. */
function pollIntervalMs(config: ScriptsConfig): number {
  return Math.max(1, config.pollIntervalMinutes) * 60 * 1000;
}

function isReadDenial(error: unknown): boolean {
  return String(error).includes('No read rights');
}

async function fetchScript(nc: NCClient, type: ScriptType, name: string): Promise<string> {
  switch (type) {
    case ScriptType.Weapon:
      return (await nc.getWeapon(name)).script;
    case ScriptType.Class:
      return (await nc.getClass(name)).script;
    case ScriptType.NPC:
      return (await nc.getNpcScript(name)).script;
  }
}

async function updateScript(
  nc: NCClient,
  type: ScriptType,
  name: string,
  script: string,
): Promise<void> {
  switch (type) {
    case ScriptType.Weapon: {
      // Saving a weapon also sets its image, which a script file does not have.
      const exists = (await nc.getWeaponList()).includes(name);
      const image = exists ? (await nc.getWeapon(name)).image : '';
      nc.createWeapon(name, image, script);
      break;
    }
    case ScriptType.Class:
      nc.updateClassScript(name, script);
      break;
    case ScriptType.NPC:
      // An NPC also needs a level and a position, which a script file does not have.
      if (!nc.getNpcList().some((npc) => npc.getName() === name)) {
        throw new Error('There is no NPC with this name. Create it on the server first.');
      }
      nc.updateNpcScript(name, script);
      break;
  }
}

async function readTextIfExists(filePath: string): Promise<string | null> {
  try {
    return await fs.promises.readFile(filePath, 'utf-8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}
