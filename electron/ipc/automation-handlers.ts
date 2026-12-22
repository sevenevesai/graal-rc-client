import type { AutomationConfig } from '../../shared/automation';
import type { GitConfig } from '../../shared/git';
import { log } from '../logger';
import type { AutomationService } from '../services/automation-service';
import { parseAutomationConfig } from '../services/automation/automation-config';
import { workspace } from '../session/workspace';
import { defineHandlers } from './define-handlers';
import { attempt, failure, type Result } from './results';

/**
 * Run on the automation service, refused until a sync workspace exists. With `failureText`, the
 * user sees that text when something goes wrong and the details go to the log.
 */
async function withAutomation<T extends object | void>(
  run: (automation: AutomationService) => T | Promise<T>,
  failureText?: string,
): Promise<Result<T>> {
  const { automation } = workspace;
  if (!automation) return failure('Automation not initialized');
  const outcome = await attempt(() => run(automation));
  if (outcome.success || !failureText) return outcome;
  log(`[Automation] ${failureText}: ${outcome.error}`);
  return failure(failureText);
}

export const automationHandlers = defineHandlers({
  'automation-get-config': () =>
    withAutomation((automation) => ({ config: automation.getConfig() })),
  'automation-save-config': ({ config }: { config: AutomationConfig }) =>
    withAutomation((automation) => automation.saveConfig(config)),
  'automation-get-status': () =>
    withAutomation((automation) => ({ status: automation.getStatus() })),
  'automation-get-raw-config': () =>
    withAutomation((automation) => ({
      raw: automation.readRawConfig(),
      path: automation.getConfigPath(),
    })),
  'automation-save-raw-config': async ({ raw }: { raw: string }) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return failure('Invalid JSON');
    }
    return withAutomation((automation) => automation.saveConfig(parseAutomationConfig(parsed)));
  },

  'git-get-config': () => withAutomation(({ git }) => ({ config: git.getConfig() })),
  'git-save-config': ({ config }: { config: GitConfig }) =>
    withAutomation(({ git }) => git.saveConfig(config)),
  'git-read-gitignore': () =>
    withAutomation(({ git }) => {
      const file = git.readGitignore();
      if (!file) throw new Error('No .gitignore found');
      return file;
    }),
  'git-save-gitignore': ({ content }: { content: string }) =>
    withAutomation(({ git }) => git.writeGitignore(content), 'Failed to save .gitignore'),

  'automation-git-info': () => withAutomation(async ({ git }) => ({ info: await git.getInfo() })),
  'automation-git-init': () => withAutomation(({ git }) => git.init(), 'git init failed'),
  'automation-git-add-remote': ({ url }: { url: string }) =>
    withAutomation(({ git }) => git.setRemote(url), 'Failed to add remote'),
  'automation-git-remove-remote': () =>
    withAutomation(({ git }) => git.removeRemote(), 'Failed to remove remote'),
  'automation-git-commit': () =>
    withAutomation(async ({ git }) => ({ committed: await git.commitManually() }), 'Commit failed'),
  'automation-git-pull': () => withAutomation(({ git }) => git.pull(), 'Pull failed'),
  'automation-git-push': () => withAutomation(({ git }) => git.push(), 'Push failed'),
});
