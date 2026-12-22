import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SaveResultTracker, type SaveOutcome } from '../../src/app/scripts/save-result-tracker';

describe('SaveResultTracker', () => {
  let outcomes: SaveOutcome[];
  let tracker: SaveResultTracker;

  beforeEach(() => {
    vi.useFakeTimers();
    outcomes = [];
    tracker = new SaveResultTracker((outcome) => outcomes.push(outcome));
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    ['weapon', 'Weapon/GUI-script -Clock added/updated by player1'],
    ['class', 'Script -Clock updated by player1'],
    ['npc', 'The script of NPC -Clock has been updated by player1'],
  ] as const)('reports a saved %s', (kind, line) => {
    tracker.expect(kind, '-Clock');
    tracker.handleRcChat(line);
    expect(outcomes).toEqual([
      expect.objectContaining({ scriptName: '-Clock', scriptType: kind, success: true }),
    ]);
  });

  it('collects the compiler errors that precede the confirmation', () => {
    tracker.expect('class', 'door');
    tracker.handleRcChat('Script compiler output for Class door:');
    tracker.handleRcChat('error: missing semicolon at line 3: x');
    tracker.handleRcChat('error: unexpected token at line 9: }');
    tracker.handleRcChat('Script door updated by player1');
    vi.runAllTimers();
    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]).toMatchObject({ scriptName: 'door', success: false });
    expect(outcomes[0].errors).toHaveLength(2);
  });

  it('reports errors by itself when no confirmation follows', () => {
    tracker.expect('weapon', '-Clock');
    tracker.handleRcChat('Script compiler output for -Clock:');
    tracker.handleRcChat('error: missing semicolon at line 3: x');
    expect(outcomes).toHaveLength(0);
    vi.runAllTimers();
    expect(outcomes).toMatchObject([{ success: false }]);
  });

  it("ignores other people's saves", () => {
    tracker.handleRcChat('Script door updated by player2');
    tracker.expect('class', 'door');
    tracker.handleRcChat('Script window updated by player2');
    tracker.handleRcChat('Script compiler output for Class window:');
    tracker.handleRcChat('error: missing semicolon at line 3: x');
    tracker.handleRcChat('Weapon/GUI-script door added/updated by player2');
    vi.runAllTimers();
    expect(outcomes).toHaveLength(0);
  });

  it('reports a save once', () => {
    tracker.expect('class', 'door');
    tracker.handleRcChat('Script door updated by player1');
    tracker.handleRcChat('Script door updated by player2');
    expect(outcomes).toHaveLength(1);
  });

  it('says nothing after a reset', () => {
    tracker.expect('class', 'door');
    tracker.handleRcChat('Script compiler output for Class door:');
    tracker.handleRcChat('error: missing semicolon at line 3: x');
    tracker.reset();
    tracker.handleRcChat('Script door updated by player1');
    vi.runAllTimers();
    expect(outcomes).toHaveLength(0);
  });
});
