import { useEffect, useState } from 'react';
import { invoke } from '../lib/ipc';
import { usePerfState } from '../lib/perf';

/** Floating indicator while a performance capture is recording (Ctrl+Alt+P toggles). */
export function PerfRecordingBadge() {
  const state = usePerfState();
  const startedAt = state?.recording?.startedAt ?? null;
  const [now, setNow] = useState(() => Date.now());
  const [marks, setMarks] = useState(0);

  useEffect(() => {
    if (startedAt === null) return;
    setMarks(0);
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  if (startedAt === null) return null;

  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000));
  const clock = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;

  const report = (action: string, request: Promise<{ success: boolean; error?: string }>) =>
    request
      .then((result) => {
        if (!result.success) console.warn(`[Perf] ${action} failed:`, result.error);
      })
      .catch((error: unknown) => console.warn(`[Perf] ${action} failed:`, error));

  const mark = () => {
    setMarks((m) => m + 1);
    report('mark', invoke('perf-mark', `badge ${marks + 1}`));
  };
  const stop = () => report('stop', invoke('perf-stop-recording'));

  return (
    <div
      className="fixed bottom-3 right-3 z-[10000] flex items-center gap-2 pl-2.5 pr-1 py-1 rounded-full bg-black/75 text-white text-xs shadow-lg select-none"
      title={`Recording performance capture to ${state?.recording?.path ?? ''}\nCtrl+Alt+M adds a mark, Ctrl+Alt+P stops.`}
    >
      <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
      <span className="font-mono tabular-nums">REC {clock}</span>
      {state?.recording?.framesPath && <span className="text-white/60">+frames</span>}
      {state?.recording?.cpuProfilePath && <span className="text-white/60">+cpu</span>}
      <button
        onClick={mark}
        className="px-2 py-0.5 rounded-full hover:bg-white/15"
        title="Add a mark (Ctrl+Alt+M)"
      >
        Mark{marks > 0 ? ` (${marks})` : ''}
      </button>
      <button
        onClick={stop}
        className="px-2 py-0.5 rounded-full hover:bg-white/15"
        title="Stop recording (Ctrl+Alt+P)"
      >
        Stop
      </button>
    </div>
  );
}
