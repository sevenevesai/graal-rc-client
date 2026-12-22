import * as fs from 'node:fs';
import path from 'node:path';
import type { FilesConfig, FilesStatus, SyncProgress, SyncPush } from '../../../shared/sync';
import { log } from '../../logger';
import type { FileEntry } from '../../protocol/client/rc-client';
import {
  downloadRemoteFile,
  listRemoteDirectory,
  uploadRemoteFile,
} from '../../session/remote-directory';
import { readWorkspaceConfig } from '../workspace-config';
import { forEachConcurrent, withRetries } from './async';
import { isInExcludedFolder } from './folder-exclusions';
import { SyncArea } from './sync-area';
import type { SyncRun } from './sync-run';

const CONCURRENT_DOWNLOADS = 10;

interface Scan {
  /** Files on the server, whether or not they need a download. */
  found: number;
  /** Names of missing or outdated files, by server folder. */
  readonly outdated: Map<string, string[]>;
}

/** Keeps the server folders the user picked in step with folders of the same name locally. */
export class FileSync extends SyncArea<FilesConfig> {
  protected readonly area = 'files';
  protected readonly configFile = 'files-config.json';

  /** Load the settings of a workspace that was used before, if file sync was set up in it. */
  restore(workspacePath: string): void {
    if (this.config?.workspacePath === workspacePath) return;
    const saved = readWorkspaceConfig(
      workspacePath,
      this.configFile,
    ) as Partial<FilesConfig> | null;
    if (saved?.selectedFolders?.length) this.setup(workspacePath, saved.selectedFolders);
  }

  setup(workspacePath: string, selectedFolders: string[]): void {
    this.config = {
      ...this.loadConfig(workspacePath, { selectedFolders, excludedFolders: [], filesCount: 0 }),
      selectedFolders,
    };
    for (const folder of selectedFolders) {
      fs.mkdirSync(path.join(workspacePath, folder), { recursive: true });
    }
    this.saveConfig();
  }

  override updateConfig(changes: Partial<FilesConfig>): void {
    super.updateConfig(changes);
    if (changes.selectedFolders) void this.restartWatching();
  }

  getStatus(): FilesStatus {
    const { config } = this;
    return {
      enabled: config?.enabled ?? false,
      lastSync: config?.lastSync ?? 0,
      foldersCount: config?.selectedFolders.length ?? 0,
      filesCount: config?.filesCount ?? 0,
      totalUploads: config?.totalUploads ?? 0,
      totalDownloads: config?.totalDownloads ?? 0,
      failedUploads: this.failedUploads(),
    };
  }

  emitStatus(): void {
    this.context.events.emit({ type: 'files-status', data: this.getStatus() });
  }

  protected emitProgress(progress: SyncProgress): void {
    this.context.events.emit({ type: 'files-progress', data: progress });
  }

  protected isConnected(): boolean {
    return true;
  }

  protected foldersToWatch({ workspacePath, selectedFolders }: FilesConfig): string[] {
    return selectedFolders
      .map((folder) => path.join(workspacePath, folder))
      .filter((folder) => fs.existsSync(folder));
  }

  protected shouldUpload(filePath: string, config: FilesConfig): boolean {
    const relativePath = path.relative(config.workspacePath, filePath);
    return !isInExcludedFolder(relativePath, config.excludedFolders);
  }

  protected describeUpload(filePath: string, { workspacePath }: FilesConfig): SyncPush {
    return { type: 'file', path: path.relative(workspacePath, filePath) };
  }

  protected async sendToServer(filePath: string, { workspacePath }: FilesConfig) {
    const serverPath = path.relative(workspacePath, filePath).replace(/\\/g, '/');
    const content = await fs.promises.readFile(filePath);
    await uploadRemoteFile(this.context.connection.rc, serverPath, content);
    return true;
  }

  protected async download(config: FilesConfig, run: SyncRun): Promise<void> {
    const scan: Scan = { found: 0, outdated: new Map() };
    for (const folder of config.selectedFolders) {
      run.update({ step: `Scanning ${folder}`, currentItem: '' });
      await this.scanFolder(folder, config, run, scan);
    }
    config.filesCount = scan.found;

    const counts = [...scan.outdated.values()].map((names) => names.length);
    run.update({ itemsTotal: counts.reduce((total, count) => total + count, 0) });

    for (const [folder, names] of scan.outdated) {
      run.update({ step: folder });
      try {
        // Checked once per folder, so that a folder without access gives one error, not one per file.
        await listRemoteDirectory(this.context.connection.rc, folder);
      } catch (error) {
        run.recordError(`Navigate ${folder}`, error);
        continue;
      }
      await forEachConcurrent(names, CONCURRENT_DOWNLOADS, (name) =>
        this.downloadFile(`${folder}/${name}`, config, run),
      );
    }
  }

  private async scanFolder(
    folder: string,
    config: FilesConfig,
    run: SyncRun,
    scan: Scan,
  ): Promise<void> {
    let entries: FileEntry[];
    let localSizes: Map<string, number>;
    try {
      const localFolder = path.join(config.workspacePath, folder);
      ({ entries } = await listRemoteDirectory(this.context.connection.rc, folder));
      await fs.promises.mkdir(localFolder, { recursive: true });
      localSizes = await readFileSizes(localFolder);
    } catch (error) {
      run.recordError(`Scan ${folder}`, error);
      return;
    }

    const files = entries.filter((entry) => !entry.isDirectory);
    const outdated = files.filter((file) => isOutdated(file, localSizes.get(file.name)));
    if (outdated.length > 0) {
      scan.outdated.set(
        folder,
        outdated.map((file) => file.name),
      );
    }
    for (let i = outdated.length; i < files.length; i++) run.recordSkip();
    scan.found += files.length;
    run.update({ currentItem: `${scan.found} files found` });

    for (const entry of entries) {
      const subfolder = `${folder}/${entry.name}`;
      if (entry.isDirectory && !isInExcludedFolder(subfolder, config.excludedFolders)) {
        await this.scanFolder(subfolder, config, run, scan);
      }
    }
  }

  private async downloadFile(serverPath: string, config: FilesConfig, run: SyncRun) {
    run.startItem(serverPath);
    const filePath = path.join(config.workspacePath, serverPath);
    try {
      const { value: content, retries } = await withRetries(() =>
        downloadRemoteFile(this.context.connection.rc, serverPath),
      );
      if (content.length === 0) {
        run.recordSkip();
        return;
      }
      await fs.promises.writeFile(filePath, content);
      this.localChanges.markDownloaded(filePath, content);
      this.clearFailedUpload(filePath, config);
      run.recordDownload(retries);
    } catch (error) {
      run.recordError(serverPath, error);
    }
  }
}

/** The listing has no checksums, so a file only counts as changed when its size differs. */
function isOutdated(file: FileEntry, localSize: number | undefined): boolean {
  return localSize === undefined || (file.size > 0 && file.size !== localSize);
}

async function readFileSizes(folder: string): Promise<Map<string, number>> {
  const sizes = new Map<string, number>();
  for (const name of await fs.promises.readdir(folder)) {
    try {
      const stats = await fs.promises.stat(path.join(folder, name));
      if (stats.isFile()) sizes.set(name, stats.size);
    } catch (error) {
      log(`[Sync] Could not read ${name}, it will be downloaded again: ${error}`);
    }
  }
  return sizes;
}
