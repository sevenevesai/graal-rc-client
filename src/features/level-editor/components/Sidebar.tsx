import { useState, type ReactNode } from 'react';
import { clamp } from '../level/tile-rect';
import { Icon } from './Icon';

const TAB_STRIP_WIDTH_PX = 36;
const DEFAULT_WIDTH_PX = 320;
const MIN_WIDTH_PX = 200;
const MAX_WIDTH_PX = 800;

export interface SidebarTab<Id extends string> {
  id: Id;
  icon: string;
  label: string;
  content: ReactNode;
}

interface SidebarProps<Id extends string> {
  tabs: SidebarTab<Id>[];
  activeTab: Id;
  onActivate: (id: Id) => void;
}

/**
 * Tabs beside the canvas. All of them stay mounted, so that switching keeps scroll positions and
 * half-finished input. Clicking the active tab collapses the sidebar.
 */
export function Sidebar<Id extends string>({ tabs, activeTab, onActivate }: SidebarProps<Id>) {
  const [width, setWidth] = useState(DEFAULT_WIDTH_PX);
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="flex min-h-0" style={{ width: TAB_STRIP_WIDTH_PX + (isCollapsed ? 0 : width) }}>
      {!isCollapsed && (
        <>
          <ResizeHandle
            width={width}
            onResize={(next) => setWidth(clamp(next, MIN_WIDTH_PX, MAX_WIDTH_PX))}
          />
          <div
            className="flex flex-col border-l border-slate-800 bg-slate-900 min-h-0"
            style={{ width }}
          >
            {tabs.map(({ id, content }) => (
              <div
                key={id}
                className="flex-col flex-1 min-h-0"
                style={{ display: id === activeTab ? 'flex' : 'none' }}
              >
                {content}
              </div>
            ))}
          </div>
        </>
      )}
      <div className="w-9 shrink-0 flex flex-col items-center py-1 gap-1 bg-slate-900 border-l border-slate-800">
        {tabs.map(({ id, icon, label }) => {
          const isShown = id === activeTab && !isCollapsed;
          return (
            <button
              key={id}
              title={label}
              onClick={() => {
                setIsCollapsed(isShown);
                onActivate(id);
              }}
              className={`w-8 h-8 flex items-center justify-center rounded transition ${
                isShown
                  ? 'bg-emerald-600/20 text-emerald-400'
                  : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon name={icon} className="text-lg" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface ResizeHandleProps {
  width: number;
  onResize: (width: number) => void;
}

/** The left edge of the sidebar. Dragging it to the left makes the sidebar wider. */
function ResizeHandle({ width, onResize }: ResizeHandleProps) {
  const [grab, setGrab] = useState<{ x: number; width: number } | null>(null);
  return (
    <div
      className="w-1 cursor-col-resize hover:bg-emerald-500/40 active:bg-emerald-500/60 transition-colors"
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        setGrab({ x: event.clientX, width });
      }}
      onPointerMove={(event) => {
        if (grab) onResize(grab.width + grab.x - event.clientX);
      }}
      onPointerUp={() => setGrab(null)}
    />
  );
}
