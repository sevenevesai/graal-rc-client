import { beforeAll, expect, it, vi } from 'vitest';
import { EXAMPLE_CATEGORIES } from '../../src/features/automation/hook-examples';
import type * as HookVariables from '../../src/features/automation/hook-variables';
import { lintCommand } from '../../src/features/automation/lint-command';

let variables: typeof HookVariables;

beforeAll(async () => {
  vi.stubGlobal('navigator', { platform: 'Win32' });
  variables = await import('../../src/features/automation/hook-variables');
});

const examples = EXAMPLE_CATEGORIES.flatMap((category) => category.examples);

it.each(examples)('$id only uses variables its event sets', ({ event, command }) => {
  const available = [...variables.BASE_VARIABLES, ...(variables.EVENT_VARIABLES[event] ?? [])].map(
    (variable) => variable.name,
  );
  const used = `${command.windows} ${command.unix}`.match(/GRAAL_\w+/g) ?? [];
  expect(available).toEqual(expect.arrayContaining(used));
});

it.each(examples)('$id is a well-formed command in both shells', ({ command }) => {
  expect(lintCommand(command.windows)).toBeNull();
  expect(lintCommand(command.unix)).toBeNull();
  expect(command.windows + command.unix).not.toMatch(/\{GRAAL/);
});

it('writes variables the way each shell reads them', () => {
  const relay = examples.find((example) => example.id === 'discord-chat-relay');
  expect(relay?.command.windows).toContain('[%GRAAL_CHAT_CHANNEL%] %GRAAL_CHAT_MESSAGE%');
  expect(relay?.command.unix).toContain('[$GRAAL_CHAT_CHANNEL] $GRAAL_CHAT_MESSAGE');
});
