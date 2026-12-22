/** Private messages seen by this app, kept for the mobile client to poll. */

export interface PmEntry {
  id: number;
  direction: 'in' | 'out';
  playerId: number;
  account: string;
  nickname: string;
  message: string;
  /** Unix milliseconds. */
  timestamp: number;
}

const MAX_PM_HISTORY = 500;

let history: PmEntry[] = [];
let lastId = 0;
let owner: string | null = null;
/**
 * Highest PM id the mobile client has read, per account. A reopened client uses it to tell
 * handled conversations from new ones instead of counting the whole history as unread.
 */
let readMarks: Record<string, number> = {};

export function addPmMessage(
  entry: Omit<PmEntry, 'id' | 'timestamp'> & { timestamp?: number },
): void {
  lastId++;
  history.push({ ...entry, id: lastId, timestamp: entry.timestamp ?? Date.now() });
  if (history.length > MAX_PM_HISTORY) history = history.slice(-MAX_PM_HISTORY);
}

/** Keeps the history across reconnects and drops it when a different account logs in. */
export function openPmHistory(account: string): void {
  if (account === owner) return;
  owner = account;
  history = [];
  readMarks = {};
}

export function getLastPmId(): number {
  return lastId;
}

export function markPmRead(account: string): void {
  readMarks[account] = lastId;
}

export function getPmHistory(sinceId?: number): {
  messages: PmEntry[];
  lastId: number;
  readMarks: Record<string, number>;
} {
  const messages = sinceId === undefined ? history : history.filter((m) => m.id > sinceId);
  return { messages, lastId, readMarks: { ...readMarks } };
}
