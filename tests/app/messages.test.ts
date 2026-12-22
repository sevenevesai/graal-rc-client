import { describe, expect, it } from 'vitest';
import { parsePmHistory } from '../../src/app/pm-history';
import { describeUnsavedWork } from '../../src/app/unsaved-work';
import { needsApproval } from '../../src/features/connect/login-refusal';
import { placeTooltip } from '../../src/features/tutorial/tooltip-position';

describe('parsePmHistory', () => {
  it('restores timestamps as dates', () => {
    const timestamp = new Date('2026-01-02T03:04:05Z');
    const history = { player1: [{ from: 'me', message: 'hi', timestamp }] };
    expect(parsePmHistory(JSON.stringify(history))).toEqual(history);
  });
});

describe('describeUnsavedWork', () => {
  it('has nothing to say when everything is saved', () => {
    expect(describeUnsavedWork({ scripts: [], files: [], isLevelModified: false })).toBeNull();
  });

  it('names a few scripts and counts the rest', () => {
    expect(
      describeUnsavedWork({ scripts: ['Weapon: a'], files: ['b.txt'], isLevelModified: false }),
    ).toBe('1 script has unsaved changes: Weapon: a. 1 file has unsaved changes: b.txt.');
    expect(
      describeUnsavedWork({
        scripts: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
        files: [],
        isLevelModified: true,
      }),
    ).toBe(
      '7 scripts have unsaved changes: a, b, c, d, e, and 2 more. ' +
        'The level editor has unsaved changes.',
    );
  });
});

describe('needsApproval', () => {
  it.each([
    'Your IP is not approved for this account',
    'Please check your email to confirm this login',
    'Secure authentication required',
  ])('recognises %s', (message) => {
    expect(needsApproval(message)).toBe(true);
  });

  it.each(['Connection lost during script upload', 'RC connection timed out', 'Invalid password'])(
    'leaves %s as an ordinary failure',
    (message) => {
      expect(needsApproval(message)).toBe(false);
    },
  );
});

describe('placeTooltip', () => {
  const viewport = { width: 1000, height: 800 };
  const tooltip = { width: 340, height: 200 };

  it('uses the preferred side when there is room', () => {
    const target = { top: 400, bottom: 440, left: 450, right: 550 };
    expect(placeTooltip(target, tooltip, viewport, 'right')).toEqual({ top: 320, left: 566 });
    expect(placeTooltip(target, tooltip, viewport)).toEqual({ top: 456, left: 330 });
  });

  it('moves to another side when there is not', () => {
    const target = { top: 700, bottom: 740, left: 450, right: 550 };
    expect(placeTooltip(target, tooltip, viewport, 'bottom')).toEqual({ top: 484, left: 330 });
  });

  it('stays inside the viewport when no side fits', () => {
    const target = { top: 0, bottom: 800, left: 0, right: 1000 };
    const { top, left } = placeTooltip(target, tooltip, viewport);
    expect(top).toBe(592);
    expect(left).toBe(8);
  });
});
