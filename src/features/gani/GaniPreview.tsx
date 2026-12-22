import { useMemo } from 'react';
import { DIRECTIONS, parseGani, TICK_SECONDS } from './parse-gani';

interface GaniPreviewProps {
  /** Base64 file contents. */
  content: string;
  fileName: string;
}

/** A summary of an animation file: its size, length and flags. */
export function GaniPreview({ content, fileName }: GaniPreviewProps) {
  const gani = useMemo(() => parseGani(atob(content)), [content]);
  const seconds = gani.frames.reduce((sum, frame) => sum + frame.waitTicks * TICK_SECONDS, 0);
  const firstFrameSprites = gani.frames[0]?.sprites[DIRECTIONS.down].length ?? 0;
  const hasFlags = gani.loop || gani.continuous || gani.singleDirection || gani.hasScript;

  return (
    <div className="min-w-[200px]">
      <div className="flex items-center gap-2 px-3 py-2 bg-slate-700/50 border-b border-slate-600">
        <span className="material-icons-round text-sm text-amber-400">animation</span>
        <span className="text-xs font-medium text-slate-200 truncate max-w-[160px]">
          {fileName}
        </span>
      </div>

      <div className="p-3 space-y-2">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <Stat icon="grid_view" color="text-purple-400" text={`${gani.spriteIds.size} sprites`} />
          <Stat icon="movie" color="text-blue-400" text={`${gani.frames.length} frames`} />
          <Stat icon="timer" color="text-emerald-400" text={`${seconds.toFixed(2)}s`} />
          <Stat icon="layers" color="text-cyan-400" text={`${firstFrameSprites} in frame`} />
        </div>

        <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-700">
          {gani.loop && <Flag color="bg-emerald-900/50 text-emerald-400" label="Loop" />}
          {gani.continuous && <Flag color="bg-blue-900/50 text-blue-400" label="Continuous" />}
          {gani.singleDirection && (
            <Flag color="bg-amber-900/50 text-amber-400" label="Single Dir" />
          )}
          {gani.hasScript && <Flag color="bg-purple-900/50 text-purple-400" label="Script" />}
          {!hasFlags && (
            <span className="text-[10px] text-slate-500 italic">No special properties</span>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ icon, color, text }: { icon: string; color: string; text: string }) {
  return (
    <div className="flex items-center gap-1.5 text-slate-400">
      <span className={`material-icons-round text-sm ${color}`}>{icon}</span>
      <span>{text}</span>
    </div>
  );
}

function Flag({ color, label }: { color: string; label: string }) {
  return <span className={`px-1.5 py-0.5 text-[10px] rounded ${color}`}>{label}</span>;
}
