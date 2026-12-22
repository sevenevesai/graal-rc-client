import { useEffect, useState } from 'react';
import { invoke } from '../../lib/ipc';
import { useStableCallback } from '../../lib/use-stable-callback';

/**
 * Load the workspace last used for this server and resume its watchers. Returns whether that is
 * still in progress.
 */
export function useSavedWorkspace(serverName: string, onLoaded: () => Promise<unknown>): boolean {
  const [isLoading, setIsLoading] = useState(true);
  const showWorkspace = useStableCallback(onLoaded);

  useEffect(() => {
    let isCurrent = true;
    const load = async () => {
      setIsLoading(true);
      const saved = await invoke('sync-auto-initialize', { serverName });
      if (saved.success) await showWorkspace();
      if (!isCurrent) return;
      setIsLoading(false);

      if (saved.success && saved.scriptsEnabled) void invoke('sync-scripts-resume');
      if (saved.success && saved.filesEnabled) void invoke('sync-files-resume');
    };
    void load();
    return () => {
      isCurrent = false;
    };
  }, [serverName, showWorkspace]);

  return isLoading;
}
