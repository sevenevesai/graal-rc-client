import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '../../lib/ipc';

export type TailscaleState = 'not-installed' | 'logged-out' | 'connected';

export interface TailscaleInfo {
  state: TailscaleState;
  dnsName: string | null;
}

const DEFAULT_PORT = 14851;
const MIN_PORT = 1024;
const MAX_PORT = 65535;

/**
 * State of the phone-facing HTTP server. The configuration lives in the main
 * process, so every action applies immediately instead of waiting for the
 * settings dialog's Save.
 */
export function useMobileServer() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [running, setRunning] = useState(false);
  const [port, setPort] = useState(DEFAULT_PORT);
  const [portInput, setPortInput] = useState(String(DEFAULT_PORT));
  const [token, setToken] = useState('');
  const [urls, setUrls] = useState<string[]>([]);
  const [tailscale, setTailscale] = useState<TailscaleInfo>({
    state: 'not-installed',
    dnsName: null,
  });
  const [error, setError] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refreshConnectInfo = useCallback(async () => {
    try {
      const info = await invoke('mobile-server-get-connect-info');
      if (!isMountedRef.current) return;
      setUrls(info.urls);
      if (info.token) setToken(info.token);
      setTailscale(info.tailscale);
    } catch (e) {
      console.error('Failed to get mobile connect info:', e);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const config = await invoke('mobile-server-get-config');
        if (!isMountedRef.current) return;
        setEnabled(config.enabled);
        setRunning(config.running);
        setPort(config.port);
        setPortInput(String(config.port));
        setToken(config.token);
      } catch (e) {
        console.error('Failed to load mobile config:', e);
      }
      await refreshConnectInfo();
      if (isMountedRef.current) setLoading(false);
    })();
  }, [refreshConnectInfo]);

  /** Runs a server action with the busy flag and error banner managed around it. */
  const runAction = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await refreshConnectInfo();
    } catch (e) {
      if (isMountedRef.current) setError(String(e));
    }
    if (isMountedRef.current) setBusy(false);
  };

  const toggleEnabled = () =>
    runAction(async () => {
      const result = await invoke('mobile-server-set-enabled', { enabled: !enabled });
      if (!isMountedRef.current) return;
      setEnabled(result.enabled);
      setRunning(result.running);
      if (result.error) setError(result.error);
    });

  const applyPort = () => {
    const requested = parseInt(portInput, 10);
    if (!Number.isFinite(requested) || requested < MIN_PORT || requested > MAX_PORT) {
      setError(`Port must be between ${MIN_PORT} and ${MAX_PORT}`);
      return Promise.resolve();
    }
    return runAction(async () => {
      const result = await invoke('mobile-server-set-port', { port: requested });
      if (!isMountedRef.current) return;
      setPort(requested);
      setRunning(result.running);
      if ('error' in result && result.error) setError(result.error);
    });
  };

  const regenerateToken = () =>
    runAction(async () => {
      const result = await invoke('mobile-server-regenerate-token');
      if (isMountedRef.current) setToken(result.token);
    });

  return {
    loading,
    busy,
    enabled,
    running,
    port,
    portInput,
    setPortInput,
    token,
    urls,
    tailscale,
    error,
    toggleEnabled,
    applyPort,
    regenerateToken,
  };
}
