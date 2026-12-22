import * as fs from 'node:fs';
import path from 'node:path';
import type { GitConfig, GitInfo } from '../../shared/git';
import type { SyncPull, SyncPush } from '../../shared/sync';
import { log } from '../logger';
import { expandCommitTemplate, type CommitTokens } from './automation/commit-message';
import { readGitInfo } from './automation/git-info';
import type { WorkspaceInfo, WorkspaceProcesses } from './automation/workspace-processes';
import { readWorkspaceConfig, writeWorkspaceConfig } from './workspace-config';

const CONFIG_FILE = 'git-config.json';
const GIT_TIMEOUT_MS = 30_000;
/** Uploads come in bursts when several scripts are saved, so they share one pull and commit. */
const MIN_PULL_INTERVAL_MS = 10_000;
const MIN_COMMIT_INTERVAL_MS = 5_000;

const DEFAULT_CONFIG: GitConfig = {
  enabled: false,
  autoCommitOnDownload: true,
  autoPushAfterCommit: false,
  autoPullBeforeUpload: true,
  commitMessageTemplate: '[graal-sync] {server} - {timestamp}',
};

const DEFAULT_GITIGNORE = `# Only track scripts by default
/*
!.gitignore
!weapons/
!classes/
!npcs/

# Graal RC sync config
!.graal-sync/
.graal-sync/*
!.graal-sync/git-config.json
!.graal-sync/automation-config.json

# OS files
.DS_Store
Thumbs.db
desktop.ini
`;

/** Version control for the sync workspace: commands from the Sync panel and automatic commits. */
export class GitService {
  private config: GitConfig;
  private lastPullAt = 0;
  private lastCommitAt = 0;

  constructor(
    private readonly workspace: WorkspaceInfo,
    private readonly processes: WorkspaceProcesses,
    private readonly onInfoChanged: () => void,
  ) {
    const saved = readWorkspaceConfig(workspace.path, CONFIG_FILE) as Partial<GitConfig> | null;
    this.config = { ...DEFAULT_CONFIG, ...saved };
  }

  getConfig(): GitConfig {
    return this.config;
  }

  saveConfig(config: GitConfig): void {
    writeWorkspaceConfig(this.workspace.path, CONFIG_FILE, config);
    this.config = config;
  }

  readGitignore(): { content: string; path: string } | null {
    const file = this.gitignorePath();
    return fs.existsSync(file) ? { content: fs.readFileSync(file, 'utf-8'), path: file } : null;
  }

  writeGitignore(content: string): void {
    fs.writeFileSync(this.gitignorePath(), content, 'utf-8');
  }

  getInfo(): Promise<GitInfo> {
    return readGitInfo((...args) => this.git(...args));
  }

  async init(): Promise<void> {
    await this.git('init');
    if (!fs.existsSync(this.gitignorePath())) this.writeGitignore(DEFAULT_GITIGNORE);
    // Staging a large workspace takes a while; the panel is told when the commit is there.
    void this.createInitialCommit();
  }

  async setRemote(url: string): Promise<void> {
    const remotes = (await this.git('remote')).split(/\s+/);
    await this.git('remote', remotes.includes('origin') ? 'set-url' : 'add', 'origin', url.trim());
  }

  async removeRemote(): Promise<void> {
    await this.git('remote', 'remove', 'origin');
  }

  /** Commit everything with the user's message template. False when there was nothing to commit. */
  commitManually(): Promise<boolean> {
    return this.commit({ type: 'manual', count: 'manual' });
  }

  async pull(): Promise<void> {
    await this.git('pull', '--ff-only');
  }

  async push(): Promise<void> {
    await this.git('push');
  }

  /** The automatic commit after scripts or files came in from the server. */
  async handlePull({ type, downloaded }: SyncPull): Promise<void> {
    if (!this.config.enabled || !this.config.autoCommitOnDownload || downloaded === 0) return;
    await logFailure('automatic commit', async () => {
      const committed = await this.commit({ type, count: String(downloaded) });
      if (committed && this.config.autoPushAfterCommit) await this.push();
    });
  }

  /**
   * The automatic pull and commit once a local change has reached the server. The pull comes
   * first, so that the commit builds on what others pushed.
   */
  async handlePush({ type, path: uploaded }: SyncPush): Promise<void> {
    if (!this.config.enabled) return;

    if (this.config.autoPullBeforeUpload && Date.now() - this.lastPullAt > MIN_PULL_INTERVAL_MS) {
      this.lastPullAt = Date.now();
      await logFailure('automatic pull', () => this.pull());
    }
    if (
      this.config.autoCommitOnDownload &&
      Date.now() - this.lastCommitAt > MIN_COMMIT_INTERVAL_MS
    ) {
      await logFailure('automatic commit', () => this.commit({ type, count: '1', path: uploaded }));
    }
  }

  private gitignorePath(): string {
    return path.join(this.workspace.path, '.gitignore');
  }

  private async git(...args: string[]): Promise<string> {
    const { stdout } = await this.processes.runProgram('git', args, { timeoutMs: GIT_TIMEOUT_MS });
    return stdout;
  }

  private commit(sync: Pick<CommitTokens, 'type' | 'count' | 'path'>): Promise<boolean> {
    return this.commitAll(
      expandCommitTemplate(this.config.commitMessageTemplate, {
        server: this.workspace.serverName,
        account: this.workspace.account,
        ...sync,
      }),
    );
  }

  private async commitAll(message: string): Promise<boolean> {
    await this.git('add', '-A');
    if ((await this.git('status', '--porcelain')).trim() === '') return false;
    await this.git('commit', '--quiet', '-m', message);
    this.lastCommitAt = Date.now();
    log(`[Git] Committed: ${message}`);
    return true;
  }

  private async createInitialCommit(): Promise<void> {
    await logFailure('initial commit', () => this.commitAll('Initial commit'));
    this.onInfoChanged();
  }
}

/** Automatic git steps run in the background, where the log is the only place to report to. */
async function logFailure(step: string, run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (error) {
    log(`[Git] The ${step} failed: ${error}`);
  }
}
