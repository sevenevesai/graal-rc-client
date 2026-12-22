import { useEffect, useMemo } from 'react';
import { sortByName, type NamedItem } from './script-list';
import { useRemoteData } from '../../lib/use-remote-data';

export interface ScriptList<T> {
  items: readonly T[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  /** Show a script the server just accepted without asking for the whole list again. */
  add: (item: T) => void;
  removeWhere: (isRemoved: (item: T) => boolean) => void;
}

/** Name-sorted scripts of one kind, fetched when the panel opens. */
export function useScriptList<T extends NamedItem>(
  fetchItems: () => Promise<readonly T[]>,
): ScriptList<T> {
  const { data, setData, isLoading, error, load } = useRemoteData(fetchItems);
  const items = useMemo(() => sortByName(data ?? []), [data]);

  useEffect(() => {
    void load();
  }, [load]);

  return {
    items,
    isLoading,
    error,
    refresh: load,
    add: (item) =>
      setData((prev) => [...(prev ?? []).filter((other) => other.name !== item.name), item]),
    removeWhere: (isRemoved) => setData((prev) => (prev ?? []).filter((item) => !isRemoved(item))),
  };
}
