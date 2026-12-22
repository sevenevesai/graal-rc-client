import React from 'react';
import type { PerfStopResult } from '../../../shared/perf/state';
import { invoke } from '../../lib/ipc';
import { usePerfState } from '../../lib/perf';

type Outcome<T> = { success: true; data?: T } | { success: false; error: string };

/** Settings → Diagnostics: live performance metrics and capture recording. */
export const DiagnosticsTab: React.FC = () => {
  const state = usePerfState();
  const [withFrames, setWithFrames] = React.useState(false);
  const [withCpuProfile, setWithCpuProfile] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [lastResult, setLastResult] = React.useState<PerfStopResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const isMountedRef = React.useRef(true);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  /** Run a perf request, showing a failure in the tab; resolves to its data, or null on failure. */
  const run = async <T,>(request: Promise<Outcome<T>>): Promise<T | null> => {
    setBusy(true);
    setError(null);
    try {
      const result = await request;
      if (!result.success) {
        if (isMountedRef.current) setError(result.error);
        return null;
      }
      return result.data ?? null;
    } catch (e) {
      if (isMountedRef.current) setError(String(e));
      return null;
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };

  const toggleMetrics = () => run(invoke('perf-set-enabled', !state?.enabled));
  const startRecording = () =>
    run(invoke('perf-start-recording', { frames: withFrames, cpuProfile: withCpuProfile }));
  const stopRecording = async () => {
    const result = await run(invoke('perf-stop-recording'));
    if (result && isMountedRef.current) setLastResult(result);
  };
  const openFolder = () => run(invoke('perf-open-folder'));

  if (!state) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-theme-muted">
        <span className="material-icons-round text-sm animate-spin mr-2">refresh</span>
        Loading...
      </div>
    );
  }

  const recording = state.recording;

  return (
    <div className="space-y-5">
      <div className="p-4 bg-inset-light dark:bg-inset-dark/50 rounded-lg">
        <div className="text-sm font-medium text-theme-text">Performance capture</div>
        <div className="text-xs text-theme-muted mt-1">
          Records main-process load, packet handling, IPC latency, renderer long tasks and
          per-process CPU once per second. Captures stay on this computer; summarize one with{' '}
          <code className="font-mono">npx tsx scripts/perf-report.ts --latest</code>.
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-3">
          {recording ? (
            <button
              onClick={stopRecording}
              disabled={busy}
              className="px-4 py-2 text-sm bg-danger text-white rounded-lg hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5"
            >
              <span className="material-icons-round text-lg">stop</span>
              Stop recording
            </button>
          ) : (
            <button
              onClick={startRecording}
              disabled={busy}
              className="px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary-dark disabled:opacity-50 flex items-center gap-1.5"
            >
              <span className="material-icons-round text-lg">fiber_manual_record</span>
              Start recording
            </button>
          )}
          <button
            onClick={openFolder}
            className="px-3 py-2 text-sm text-theme-muted hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg flex items-center gap-1.5"
          >
            <span className="material-icons-round text-lg">folder_open</span>
            Open captures folder
          </button>
        </div>

        <label className={`flex items-start gap-2 text-sm ${recording ? 'opacity-50' : ''}`}>
          <input
            type="checkbox"
            className="mt-0.5"
            checked={withFrames}
            disabled={!!recording}
            onChange={(e) => setWithFrames(e.target.checked)}
          />
          <span>
            <span className="text-theme-text">Also record packet frames for offline replay</span>
            <span className="block text-xs text-theme-muted">
              Lets <code className="font-mono">scripts/perf-replay.ts</code> re-run this session's
              traffic through the client deterministically. The file contains chat, PMs, player
              accounts and scripts as received from the server; don't share it.
            </span>
          </span>
        </label>

        <label className={`flex items-start gap-2 text-sm ${recording ? 'opacity-50' : ''}`}>
          <input
            type="checkbox"
            className="mt-0.5"
            checked={withCpuProfile}
            disabled={!!recording}
            onChange={(e) => setWithCpuProfile(e.target.checked)}
          />
          <span>
            <span className="text-theme-text">Also record a CPU profile of the main process</span>
            <span className="block text-xs text-theme-muted">
              Names the functions behind each freeze in the report (and opens in Chrome DevTools).
              Costs a few percent of CPU while recording.
            </span>
          </span>
        </label>

        {recording && (
          <div className="text-xs text-theme-muted break-all">
            Recording to <span className="font-mono">{recording.path}</span>
            {recording.framesPath && (
              <>
                {' '}
                and <span className="font-mono">{recording.framesPath}</span>
              </>
            )}
          </div>
        )}
        {lastResult && !recording && (
          <div className="text-xs text-theme-muted break-all">
            Saved {lastResult.seconds}s capture:{' '}
            <span className="font-mono">{lastResult.path}</span>
            {lastResult.framesPath && (
              <> (+ {(lastResult.framesBytes / 1048576).toFixed(1)} MB frames)</>
            )}
            {lastResult.cpuProfilePath && <> (+ CPU profile)</>}
          </div>
        )}
        {error && <div className="text-xs text-danger">{error}</div>}
      </div>

      <div className="flex items-center justify-between p-3 rounded-lg border border-theme-border">
        <div>
          <div className="text-sm text-theme-text">Live metrics</div>
          <div className="text-xs text-theme-muted">
            Keeps the last 10 minutes in memory for the MCP{' '}
            <code className="font-mono">rc_perf</code> tool and{' '}
            <code className="font-mono">GET http://localhost:14850/perf</code>. Recording turns this
            on.
          </div>
        </div>
        <button
          onClick={toggleMetrics}
          disabled={busy || !!recording}
          className={`px-3 py-1.5 text-sm rounded-lg disabled:opacity-50 ${state.enabled ? 'bg-primary text-white' : 'bg-inset-light dark:bg-inset-dark text-theme-text'}`}
        >
          {state.enabled ? 'On' : 'Off'}
        </button>
      </div>

      <div className="text-xs text-theme-muted space-y-1">
        <div>
          <kbd className="font-mono">Ctrl+Alt+P</kbd> start/stop recording ·{' '}
          <kbd className="font-mono">Ctrl+Alt+M</kbd> add a mark (e.g. when something feels slow)
        </div>
        <div>Open DevTools adds renderer overhead; captures note whether it was open.</div>
      </div>
    </div>
  );
};
