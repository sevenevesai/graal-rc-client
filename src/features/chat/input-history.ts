/** Sent lines, recalled with the arrow keys as in a terminal. */
export interface InputHistory {
  readonly entries: readonly string[];
  /** How many entries back the input is showing; 0 when it shows what the user typed. */
  readonly stepsBack: number;
  /** What the user had typed before recalling, restored on the way back. */
  readonly draft: string;
}

export const EMPTY_HISTORY: InputHistory = { entries: [], stepsBack: 0, draft: '' };

export function addEntry({ entries }: InputHistory, line: string): InputHistory {
  const isRepeat = line === '' || line === entries.at(-1);
  return { ...EMPTY_HISTORY, entries: isRepeat ? entries : [...entries, line] };
}

export function stopRecalling(history: InputHistory): InputHistory {
  return history.stepsBack === 0 ? history : { ...EMPTY_HISTORY, entries: history.entries };
}

/** Move one entry back (1) or forward (-1). Null when there is nothing in that direction. */
export function recall(
  history: InputHistory,
  direction: 1 | -1,
  current: string,
): { history: InputHistory; text: string } | null {
  const stepsBack = history.stepsBack + direction;
  if (stepsBack < 0 || stepsBack > history.entries.length) return null;
  const draft = history.stepsBack === 0 ? current : history.draft;
  const text = stepsBack === 0 ? draft : history.entries[history.entries.length - stepsBack];
  return { history: { ...history, stepsBack, draft }, text };
}
