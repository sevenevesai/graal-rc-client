import { expect, it } from 'vitest';
import { normalizeGitUrl } from '../../src/features/sync/git-url';

it.each([
  ['git@example.com:user/repo.git', 'git@example.com:user/repo.git'],
  ['ssh://example.com:2222/user/repo', 'ssh://example.com:2222/user/repo'],
  [' https://example.com/user/repo ', 'https://example.com/user/repo'],
  ['example.com/user/repo', 'https://example.com/user/repo'],
])('accepts %s', (input, url) => {
  expect(normalizeGitUrl(input)).toBe(url);
});

it.each(['', 'repo', '--upload-pack=x', 'https://example.com/a b', 'ext::sh -c x'])(
  'rejects %j',
  (input) => {
    expect(normalizeGitUrl(input)).toBeNull();
  },
);
