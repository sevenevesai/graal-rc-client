import { expect, it } from 'vitest';
import { formatNpcFlags } from '../../src/features/scripts/npc-flags';

it('writes one key=value line per flag', () => {
  expect(formatNpcFlags({ count: 3, open: true, items: ['a', 'b'], note: 'x=y' })).toBe(
    'count=3\nopen=true\nitems=a,b\nnote=x=y',
  );
  expect(formatNpcFlags({})).toBe('');
});
