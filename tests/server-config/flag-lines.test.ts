import { expect, it } from 'vitest';
import { parseFlagLines } from '../../src/features/server-config/flag-lines';

it('trims flags and skips blank lines', () => {
  expect(parseFlagLines('server.a=1\r\n\n  serverr.b=x,y  \n')).toEqual([
    'server.a=1',
    'serverr.b=x,y',
  ]);
});
