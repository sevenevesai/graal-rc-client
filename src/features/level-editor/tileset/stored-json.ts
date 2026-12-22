/** JSON values kept in localStorage. Unreadable data counts as missing. */

export function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored === null ? fallback : (JSON.parse(stored) as T);
  } catch (error) {
    console.warn(`Ignoring unreadable data in localStorage key "${key}":`, error);
    return fallback;
  }
}

export function writeStoredJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // Images are stored inline, so a large library can exceed the browser's storage quota.
    console.error(`Could not save localStorage key "${key}":`, error);
  }
}

export interface PerServerStore<T> {
  load(serverName: string): T | null;
  save(serverName: string, value: T): void;
  clear(serverName: string): void;
}

/** One value per server name, all under a single localStorage key. */
export function createPerServerStore<T>(key: string): PerServerStore<T> {
  const readAll = () => readStoredJson<Record<string, T>>(key, {});
  return {
    load: (serverName) => readAll()[serverName] ?? null,
    save: (serverName, value) => {
      if (serverName) writeStoredJson(key, { ...readAll(), [serverName]: value });
    },
    clear: (serverName) => {
      const all = readAll();
      delete all[serverName];
      writeStoredJson(key, all);
    },
  };
}
