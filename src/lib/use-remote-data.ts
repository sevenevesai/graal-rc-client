import { useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useStableCallback } from './use-stable-callback';

export interface RemoteData<T> {
  /** Null until the first successful load. */
  data: T | null;
  setData: Dispatch<SetStateAction<T | null>>;
  /** Also true before the first load starts, so no empty state shows on the first render. */
  isLoading: boolean;
  error: string | null;
  /** Stable. A call while a request is running is ignored, which also covers StrictMode. */
  load: () => Promise<void>;
}

interface RemoteDataOptions<T> {
  /** A copy fetched earlier, for components that remount. */
  initial?: T | null;
  onLoaded?: (data: T) => void;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Load state for one server value. `fetchData` rejects to report a failure. */
export function useRemoteData<T>(
  fetchData: () => Promise<T>,
  { initial = null, onLoaded }: RemoteDataOptions<T> = {},
): RemoteData<T> {
  const [data, setData] = useState<T | null>(initial);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isFetchingRef = useRef(false);

  const load = useStableCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    setIsFetching(true);
    setError(null);
    try {
      const loaded = await fetchData();
      setData(loaded);
      onLoaded?.(loaded);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      isFetchingRef.current = false;
      setIsFetching(false);
    }
  });

  return {
    data,
    setData,
    isLoading: isFetching || (data === null && error === null),
    error,
    load,
  };
}
