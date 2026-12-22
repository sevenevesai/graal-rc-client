import { useCallback, useState } from 'react';
import type { PerServerStore } from '../tileset/stored-json';

/** State saved per server. Setting null removes the saved value. */
export function usePerServerValue<T>(
  store: PerServerStore<T>,
  serverName: string,
): [T | null, (value: T | null) => void] {
  const [entry, setEntry] = useState(() => ({ serverName, value: store.load(serverName) }));

  let current = entry;
  if (entry.serverName !== serverName) {
    current = { serverName, value: store.load(serverName) };
    setEntry(current);
  }

  const setValue = useCallback(
    (value: T | null) => {
      if (value === null) store.clear(serverName);
      else store.save(serverName, value);
      setEntry({ serverName, value });
    },
    [store, serverName],
  );
  return [current.value, setValue];
}
