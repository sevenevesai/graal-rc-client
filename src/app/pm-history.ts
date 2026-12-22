import type { PMMessage } from '../features/players/PlayerDetailPanel';

/** Private messages by account. */
type PmConversations = Readonly<Record<string, PMMessage[]>>;

const STORAGE_KEY = 'graal-rc-pm-history';

export function parsePmHistory(json: string): PmConversations {
  const stored = JSON.parse(json) as Record<
    string,
    (Omit<PMMessage, 'timestamp'> & { timestamp: string })[]
  >;
  return Object.fromEntries(
    Object.entries(stored).map(([account, messages]) => [
      account,
      messages.map((message) => ({ ...message, timestamp: new Date(message.timestamp) })),
    ]),
  );
}

export function loadPmHistory(): PmConversations {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return {};
  try {
    return parsePmHistory(stored);
  } catch (error) {
    console.error('Could not read the PM history:', error);
    return {};
  }
}

export function savePmHistory(conversations: PmConversations): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
  } catch (error) {
    // Most likely the storage quota. The messages stay available until the app closes.
    console.error('Could not save the PM history:', error);
  }
}
