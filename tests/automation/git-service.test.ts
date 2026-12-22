import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import path from 'node:path';
import { beforeAll, expect, it, vi } from 'vitest';
import { WorkspaceProcesses } from '../../electron/services/automation/workspace-processes';
import { GitService } from '../../electron/services/git-service';
import { temporaryWorkspace } from '../sync/fakes';

beforeAll(() => {
  // Commits need an author, and the computer running the tests may not have one configured.
  for (const role of ['AUTHOR', 'COMMITTER']) {
    vi.stubEnv(`GIT_${role}_NAME`, 'player1');
    vi.stubEnv(`GIT_${role}_EMAIL`, 'player1@example.com');
  }
});

async function setUp(serverName: string) {
  const workspace = { path: temporaryWorkspace(), serverName, account: 'player1' };
  const onInfoChanged = vi.fn();
  const git = new GitService(workspace, new WorkspaceProcesses(workspace), onInfoChanged);
  expect((await git.getInfo()).isRepo).toBe(false);
  await git.init();
  await vi.waitFor(() => expect(onInfoChanged).toHaveBeenCalled(), 10_000);
  return { git, workspacePath: workspace.path };
}

const lastMessage = (cwd: string) =>
  execFileSync('git', ['log', '-1', '--format=%s'], { cwd, encoding: 'utf-8' }).trim();

it('commits with the server name in the message, without a shell reading it', async () => {
  const serverName = 'Mine" & echo INJECTED > injected.txt & rem $(id) `id`';
  const { git, workspacePath } = await setUp(serverName);
  git.saveConfig({ ...git.getConfig(), commitMessageTemplate: '{server} - {type}' });
  fs.mkdirSync(path.join(workspacePath, 'weapons'));
  fs.writeFileSync(path.join(workspacePath, 'weapons', 'Example.gs2'), 'x');

  expect((await git.getInfo()).uncommitted).toBe(2);
  expect(await git.commitManually()).toBe(true);

  expect(lastMessage(workspacePath)).toBe(`${serverName} - manual`);
  expect(fs.existsSync(path.join(workspacePath, 'injected.txt'))).toBe(false);
  expect(await git.getInfo()).toMatchObject({
    dirty: false,
    lastCommitMessage: `${serverName} - manual`,
  });
  expect(await git.commitManually()).toBe(false);
});

it('adds, replaces and removes the remote', async () => {
  const { git } = await setUp('My Server');
  await git.setRemote('https://example.com/a.git');
  await git.setRemote('https://example.com/b.git" --upload-pack="echo');
  expect((await git.getInfo()).remote).toBe('https://example.com/b.git" --upload-pack="echo');
  await git.removeRemote();
  expect((await git.getInfo()).remote).toBeNull();
});
