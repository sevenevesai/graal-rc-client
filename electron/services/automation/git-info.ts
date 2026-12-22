import type { GitInfo } from '../../../shared/git';

/** Runs `git` with the given arguments and resolves to its output. */
export type RunGit = (...args: string[]) => Promise<string>;

const NOT_A_REPO: GitInfo = {
  isRepo: false,
  branch: null,
  remote: null,
  dirty: false,
  uncommitted: 0,
  ahead: 0,
  behind: 0,
  lastCommitMessage: null,
  lastCommitHash: null,
};

export async function readGitInfo(git: RunGit): Promise<GitInfo> {
  /** Null when git fails, which for these questions means "there is none". */
  const ask = (...args: string[]) =>
    git(...args).then(
      (output) => output.trim() || null,
      () => null,
    );

  if ((await ask('rev-parse', '--is-inside-work-tree')) === null) return NOT_A_REPO;

  const branch = await ask('branch', '--show-current');
  const remote = await ask('remote', 'get-url', 'origin');
  const changes = await ask('status', '--porcelain', '-uall');
  const lastCommit = await ask('log', '-1', '--format=%h%x00%s');
  const [hash = null, message = null] = lastCommit?.split('\0') ?? [];
  const uncommitted = changes?.split('\n').length ?? 0;

  let ahead = 0;
  let behind = 0;
  if (branch && remote) {
    // A failed fetch (offline, no access) still leaves the counts from the last one.
    await ask('fetch', '--quiet');
    const counts = await ask('rev-list', '--left-right', '--count', `origin/${branch}...${branch}`);
    [behind, ahead] = counts?.split(/\s+/).map(Number) ?? [0, 0];
  }

  return {
    isRepo: true,
    branch,
    remote,
    dirty: uncommitted > 0,
    uncommitted,
    ahead,
    behind,
    lastCommitHash: hash,
    lastCommitMessage: message,
  };
}
