import {
  exec,
  execFile,
  type ChildProcess,
  type ExecFileOptionsWithStringEncoding,
  type ExecOptionsWithStringEncoding,
} from 'node:child_process';
import { hookEnvironment } from './hook-environment';

const MAX_OUTPUT_BYTES = 1024 * 1024;

export interface WorkspaceInfo {
  readonly path: string;
  readonly serverName: string;
  readonly account: string;
}

export interface CommandOutput {
  readonly stdout: string;
  readonly stderr: string;
}

export class CommandTimeout extends Error {}

interface RunOptions {
  readonly timeoutMs: number;
  /** Added to the GRAAL_* variables every command gets. */
  readonly variables?: Readonly<Record<string, string>>;
}

/** Accepted by both `exec` and `execFile`. */
type Settings = ExecOptionsWithStringEncoding & ExecFileOptionsWithStringEncoding;
type Callback = (
  error: (Error & { killed?: boolean }) | null,
  stdout: string,
  stderr: string,
) => void;

/**
 * Runs the child processes of one sync workspace: inside its folder, with the GRAAL_* variables
 * set, and all stopped together when the workspace closes.
 */
export class WorkspaceProcesses {
  private readonly running = new Set<ChildProcess>();
  private closed = false;

  constructor(private readonly workspace: WorkspaceInfo) {}

  /** Run a command line the user wrote, through the system shell. */
  runShell(commandLine: string, options: RunOptions): Promise<CommandOutput> {
    return this.run(options, (settings, done) => exec(commandLine, settings, done));
  }

  /** Run a program without a shell. Arguments need no quoting and cannot add commands. */
  runProgram(
    program: string,
    args: readonly string[],
    options: RunOptions,
  ): Promise<CommandOutput> {
    return this.run(options, (settings, done) => execFile(program, args, settings, done));
  }

  close(): void {
    this.closed = true;
    for (const child of this.running) child.kill();
    this.running.clear();
  }

  private run(
    { timeoutMs, variables }: RunOptions,
    start: (settings: Settings, done: Callback) => ChildProcess,
  ): Promise<CommandOutput> {
    if (this.closed) return Promise.reject(new Error('The sync workspace is closed'));
    return new Promise((resolve, reject) => {
      const child = start(this.settings(timeoutMs, variables), (error, stdout, stderr) => {
        this.running.delete(child);
        if (!error) resolve({ stdout, stderr });
        else if (error.killed && !this.closed) reject(new CommandTimeout());
        else reject(new Error(`${error.message}\nstdout: ${stdout}\nstderr: ${stderr}`));
      });
      this.running.add(child);
    });
  }

  private settings(timeoutMs: number, variables: RunOptions['variables']): Settings {
    return {
      cwd: this.workspace.path,
      env: {
        ...process.env,
        ...hookEnvironment({
          GRAAL_SERVER: this.workspace.serverName,
          GRAAL_WORKSPACE: this.workspace.path,
          GRAAL_ACCOUNT: this.workspace.account,
          ...variables,
        }),
      },
      encoding: 'utf8',
      timeout: timeoutMs,
      maxBuffer: MAX_OUTPUT_BYTES,
      windowsHide: true,
    };
  }
}
