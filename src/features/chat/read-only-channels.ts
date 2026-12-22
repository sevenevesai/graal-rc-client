/**
 * Channels the user marked read-only, per server. Some of a server's IRC channels are logs that
 * silently drop whatever is sent to them, and neither the name nor the protocol tells which, so
 * every channel starts writable and the user marks the logs. The RC channel is always writable.
 */
const STORAGE_KEY = 'graal-rc-readonly-channels-by-server';

function readAll(): Record<string, string[]> {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? (JSON.parse(stored) as Record<string, string[]>) : {};
  } catch (error) {
    console.warn('Ignoring unreadable read-only channels:', error);
    return {};
  }
}

export function loadReadOnlyChannels(serverName: string): string[] {
  return readAll()[serverName] ?? [];
}

export function saveReadOnlyChannels(serverName: string, channels: readonly string[]): void {
  const all = readAll();
  if (channels.length > 0) all[serverName] = [...channels];
  else delete all[serverName];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}
