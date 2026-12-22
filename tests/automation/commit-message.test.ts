import { expect, it } from 'vitest';
import { expandCommitTemplate } from '../../electron/services/automation/commit-message';

const NOW = new Date('2030-01-02T03:04:05Z');
const TOKENS = { server: 'My Server', account: 'player1', type: 'scripts', count: '3' };

it('fills in every token', () => {
  const template = '{server}/{account}: {count} {type} on {date}, {timestamp}';
  expect(expandCommitTemplate(template, TOKENS, NOW)).toBe(
    'My Server/player1: 3 scripts on 2030-01-02, 2030-01-02 03:04:05',
  );
});

it('keeps placeholders it has no value for', () => {
  expect(expandCommitTemplate('{path} {nope} {constructor}', TOKENS, NOW)).toBe(
    '{path} {nope} {constructor}',
  );
});

it('does not expand tokens inside values', () => {
  expect(expandCommitTemplate('{server}', { ...TOKENS, server: '{account}' }, NOW)).toBe(
    '{account}',
  );
});

it('falls back to a fixed message when the template is empty', () => {
  expect(expandCommitTemplate('', TOKENS, NOW)).toBe('[graal-sync] manual commit');
});
