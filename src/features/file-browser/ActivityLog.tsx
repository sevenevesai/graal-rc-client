import { useEffect, useRef } from 'react';
import type { ActivityLogState } from './use-activity-log';

export function ActivityLog({ log }: { log: ActivityLogState }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [log.entries]);

  return (
    <div
      className="border-t border-theme-border bg-slate-950 flex flex-col"
      style={{ height: log.height }}
    >
      <div
        className="h-1 bg-slate-800 hover:bg-primary/50 cursor-ns-resize transition-colors"
        onMouseDown={log.startResize}
      />
      <div className="flex items-center justify-between px-2 py-0.5 bg-slate-900 border-b border-slate-800">
        <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
          Activity
        </span>
        <button
          onClick={log.clear}
          className="text-slate-500 hover:text-slate-300 transition-colors"
          title="Clear log"
        >
          <span className="material-icons-round text-sm">clear_all</span>
        </button>
      </div>
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-1 font-mono text-[11px] leading-relaxed"
      >
        {log.entries.map((message, index) => (
          <div key={index} className="text-slate-400 whitespace-nowrap">
            {message}
          </div>
        ))}
      </div>
    </div>
  );
}
