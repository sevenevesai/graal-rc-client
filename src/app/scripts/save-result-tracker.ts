import type { ScriptKind } from '../../../shared/scripts';
import type { ScriptSaveResult } from '../../features/scripts/ScriptSaveToast';

export type SaveOutcome = Omit<ScriptSaveResult, 'id' | 'timestamp'>;

/** How long to wait for the first compiler error after the server announces compiler output. */
const FIRST_ERROR_WAIT_MS = 500;
/** How long to wait for another error after one arrived. */
const NEXT_ERROR_WAIT_MS = 300;

const COMPILER_OUTPUT = /^Script compiler output for (?:Class )?(.+):$/;
const SAVED: Readonly<Record<ScriptKind, RegExp>> = {
  weapon: /^Weapon\/GUI-script (.+) (?:added\/updated|added|updated) by .+$/,
  class: /^Script (.+) updated by .+$/,
  npc: /^The script of NPC (.+) has been updated by .+$/,
};

interface TrackedScript {
  readonly kind: ScriptKind;
  readonly name: string;
}

/**
 * Finds the outcome of the user's own saves in RC chat. The save request itself never reports
 * compiler errors: the server posts "Script compiler output for X:", the errors one per line, and
 * "... updated by <account>", and it posts them to all staff. Only the script given to `expect` is
 * followed, so other people's saves stay out of the way.
 */
export class SaveResultTracker {
  private expected: TrackedScript | null = null;
  private output: (TrackedScript & { readonly errors: string[] }) | null = null;
  private outputTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly report: (outcome: SaveOutcome) => void) {}

  /** Follow this save. Call before sending it, since the chat lines can beat the response. */
  expect(kind: ScriptKind, name: string): void {
    this.expected = { kind, name };
  }

  /** The save was never sent, so no chat lines will follow. */
  forget(): void {
    this.expected = null;
  }

  reset(): void {
    this.forget();
    this.discardOutput();
  }

  handleRcChat(line: string): void {
    const { expected } = this;
    if (!expected) return;

    if (COMPILER_OUTPUT.exec(line)?.[1] === expected.name) {
      this.finishOutput();
      this.output = { ...expected, errors: [] };
      this.finishOutputAfter(FIRST_ERROR_WAIT_MS);
    } else if (line.startsWith('error:')) {
      if (this.output?.name !== expected.name) return;
      this.output.errors.push(line);
      this.finishOutputAfter(NEXT_ERROR_WAIT_MS);
    } else if (SAVED[expected.kind].exec(line)?.[1] === expected.name) {
      this.finishSave(expected);
    }
  }

  private finishSave(saved: TrackedScript): void {
    this.expected = null;
    if (this.output?.errors.length) {
      this.finishOutput();
      return;
    }
    this.discardOutput();
    this.report({
      scriptName: saved.name,
      scriptType: saved.kind,
      success: true,
      message: 'Script saved successfully',
      errors: [],
    });
  }

  private finishOutputAfter(delayMs: number): void {
    clearTimeout(this.outputTimer);
    this.outputTimer = setTimeout(() => this.finishOutput(), delayMs);
  }

  private finishOutput(): void {
    const { output } = this;
    this.discardOutput();
    if (!output?.errors.length) return;
    this.report({
      scriptName: output.name,
      scriptType: output.kind,
      success: false,
      message: output.errors[0],
      errors: output.errors,
    });
  }

  private discardOutput(): void {
    clearTimeout(this.outputTimer);
    this.output = null;
  }
}
