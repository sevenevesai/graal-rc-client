import { expect, it } from 'vitest';
import { errorLine } from '../../src/features/scripts/save-error-line';

it('finds the line number of a compiler error', () => {
  expect(errorLine('error: missing semicolon at line 18: foo()')).toBe(18);
  expect(errorLine('error: unknown class')).toBeNull();
});
