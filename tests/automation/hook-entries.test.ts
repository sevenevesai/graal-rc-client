import { expect, it } from 'vitest';
import type { AutomationConfig } from '../../shared/automation';
import { createEntry, toConfig, toEntries } from '../../src/features/automation/hook-entries';
import { lintCommand } from '../../src/features/automation/lint-command';

it('round-trips a config, keeping the order of commands per event', () => {
  const config: AutomationConfig = {
    hooks: { timeoutSeconds: 10, onConnected: ['b', 'a'], onPlayerLeft: ['c'] },
  };
  expect(toConfig(toEntries(config), 10)).toEqual(config);
});

it('gives the same config whatever the order of events in the list', () => {
  const left = createEntry('onPlayerLeft', 'c');
  const connected = createEntry('onConnected', 'a');
  expect(JSON.stringify(toConfig([left, connected], 30))).toBe(
    JSON.stringify(toConfig([connected, left], 30)),
  );
});

it.each([
  ["echo 'open", 'Unmatched single quote'],
  ['echo "open', 'Unmatched double quote'],
  ['echo hi >> ', 'Command ends with an incomplete operator'],
  ['| sort', 'Command starts with an operator'],
  ['echo $(date', 'Unmatched parentheses'],
  ['sudo rm -rf /', 'Destructive command targeting root'],
])('warns about %s', (command, warning) => {
  expect(lintCommand(command)).toBe(warning);
});

it.each(['', 'echo "it is" >> log.txt', 'rm -rf build'])('accepts %j', (command) => {
  expect(lintCommand(command)).toBeNull();
});
