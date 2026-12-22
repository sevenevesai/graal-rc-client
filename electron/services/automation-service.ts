import * as fs from 'node:fs';
import {
  type AutomationConfig,
  type AutomationStatus,
  type HookEventName,
} from '../../shared/automation';
import { ScriptType, type SyncPull, type SyncPush } from '../../shared/sync';
import { log } from '../logger';
import { parseAutomationConfig } from './automation/automation-config';
import {
  CommandTimeout,
  WorkspaceProcesses,
  type WorkspaceInfo,
} from './automation/workspace-processes';
import { GitService } from './git-service';
import { readWorkspaceConfig, workspaceConfigPath, writeWorkspaceConfig } from './workspace-config';

const CONFIG_FILE = 'automation-config.json';

/** Values of GRAAL_SCRIPT_TYPE, by the workspace folder a script lives in. */
const SCRIPT_TYPE_NAMES: Record<string, string> = {
  [ScriptType.Weapon]: 'weapon',
  [ScriptType.Class]: 'class',
  [ScriptType.NPC]: 'npc',
};

export interface AutomationListeners {
  onStatus(status: AutomationStatus): void;
  onGitInfoChanged(): void;
}

/** Runs the user's shell commands when something happens on the server, and git after a sync. */
export class AutomationService {
  readonly git: GitService;
  private readonly processes: WorkspaceProcesses;
  private config: AutomationConfig;
  private status: AutomationStatus = {
    lastEvent: null,
    lastEventTime: null,
    lastResult: null,
    lastError: null,
  };

  constructor(
    readonly workspace: WorkspaceInfo,
    private readonly listeners: AutomationListeners,
  ) {
    this.processes = new WorkspaceProcesses(workspace);
    this.git = new GitService(workspace, this.processes, () => listeners.onGitInfoChanged());
    this.config = parseAutomationConfig(readWorkspaceConfig(workspace.path, CONFIG_FILE));
  }

  dispose(): void {
    this.processes.close();
  }

  getConfig(): AutomationConfig {
    return this.config;
  }

  saveConfig(config: AutomationConfig): void {
    writeWorkspaceConfig(this.workspace.path, CONFIG_FILE, config);
    this.config = config;
  }

  getConfigPath(): string {
    return workspaceConfigPath(this.workspace.path, CONFIG_FILE);
  }

  /** The config file as text, for the raw editor. */
  readRawConfig(): string {
    const configPath = this.getConfigPath();
    return fs.existsSync(configPath)
      ? fs.readFileSync(configPath, 'utf-8')
      : JSON.stringify(this.config, null, 2);
  }

  getStatus(): AutomationStatus {
    return this.status;
  }

  /** Run the commands for an event in order. A failing command stops the ones after it. */
  async runHook(event: HookEventName, variables?: Record<string, string>): Promise<void> {
    const commands = this.config.hooks[event];
    if (!commands?.length) return;

    const { timeoutSeconds } = this.config.hooks;
    log(`[Automation] Running ${commands.length} command(s) for ${event}`);
    try {
      for (const command of commands) {
        const { stdout, stderr } = await this.processes.runShell(command, {
          timeoutMs: timeoutSeconds * 1000,
          variables,
        });
        if (stdout.trim()) log(`[Automation] ${event} stdout: ${stdout.trim()}`);
        if (stderr.trim()) log(`[Automation] ${event} stderr: ${stderr.trim()}`);
      }
      this.reportOutcome(event, null);
    } catch (error) {
      const reason =
        error instanceof CommandTimeout ? `Hook timed out after ${timeoutSeconds}s` : String(error);
      log(`[Automation] ${event} failed: ${reason}`);
      this.reportOutcome(event, reason);
    }
  }

  async handleSyncPull(pull: SyncPull): Promise<void> {
    await this.git.handlePull(pull);
    await this.runHook('onSyncPullComplete', {
      GRAAL_SYNC_TYPE: pull.type,
      GRAAL_SYNC_COUNT: String(pull.downloaded),
    });
  }

  async handleSyncPush(push: SyncPush): Promise<void> {
    await this.git.handlePush(push);
    const variables: Record<string, string> = {
      GRAAL_SYNC_TYPE: push.type,
      GRAAL_SYNC_PATH: push.path,
    };
    if (push.type === 'script') {
      // Script names may contain slashes themselves, so only the first one separates the folder.
      const slash = push.path.indexOf('/');
      variables.GRAAL_SCRIPT_TYPE = SCRIPT_TYPE_NAMES[push.path.slice(0, slash)];
      variables.GRAAL_SCRIPT_NAME = push.path.slice(slash + 1);
    }
    await this.runHook('onSyncPushComplete', variables);
  }

  private reportOutcome(event: HookEventName, error: string | null): void {
    this.status = {
      lastEvent: event,
      lastEventTime: Date.now(),
      lastResult: error === null ? 'success' : 'error',
      lastError: error,
    };
    this.listeners.onStatus(this.status);
  }
}
