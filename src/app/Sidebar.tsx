import { Fragment, useEffect, useMemo, useState } from 'react';
import { useStableCallback } from '../lib/use-stable-callback';
import { isScriptTool, TOOL_GROUPS, TOOLS, type ToolId } from './tools';
import { useTheme } from './use-theme';

interface SidebarProps {
  readonly activeTool: ToolId;
  readonly onOpenTool: (tool: ToolId) => void;
  readonly hasNpcServer: boolean;
  readonly unreadPmCount: number;
  readonly pingMs: number | null;
  readonly onOpenTutorials: () => void;
}

/** Ctrl+1 to Ctrl+9 open the first nine visible tools. */
const SHORTCUT_COUNT = 9;

const FOOTER_BUTTON_CLASS =
  'p-2 rounded-lg hover:bg-hover-light dark:hover:bg-hover-dark transition-colors';

export function Sidebar({
  activeTool,
  onOpenTool,
  hasNpcServer,
  unreadPmCount,
  pingMs,
  onOpenTutorials,
}: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { theme, toggleTheme } = useTheme();

  const groups = useMemo(
    () => TOOL_GROUPS.filter((tools) => hasNpcServer || !tools.some(isScriptTool)),
    [hasNpcServer],
  );
  const shortcuts = groups.flat().slice(0, SHORTCUT_COUNT);
  useToolShortcuts(shortcuts, onOpenTool);

  return (
    <aside
      data-region="sidebar"
      className={`${isCollapsed ? 'w-16' : 'w-56'} bg-surface-light/90 dark:bg-surface-dark/90 backdrop-blur-sm border-l border-theme-border flex flex-col shrink-0 transition-all duration-300`}
    >
      <div className="px-4 py-3 border-b border-theme-border flex justify-between items-center">
        {!isCollapsed && (
          <h2 className="text-xs font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider">
            Tools
          </h2>
        )}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className={`p-1 rounded-md hover:bg-hover-light dark:hover:bg-hover-dark text-gray-400 dark:text-slate-500 transition-colors ${isCollapsed ? 'mx-auto' : ''}`}
          title={isCollapsed ? 'Expand' : 'Collapse'}
        >
          <span className="material-icons-round text-lg">flip</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
        {groups.map((tools, i) => (
          <Fragment key={tools[0]}>
            {i > 0 && <div className="my-3 border-t border-theme-border w-full" />}
            {tools.map((tool) => {
              const position = shortcuts.indexOf(tool);
              return (
                <ToolButton
                  key={tool}
                  tool={tool}
                  isActive={tool === activeTool}
                  isCollapsed={isCollapsed}
                  shortcut={position >= 0 ? `Ctrl+${position + 1}` : undefined}
                  badge={tool === 'players' ? unreadPmCount : 0}
                  onClick={() => onOpenTool(tool)}
                />
              );
            })}
          </Fragment>
        ))}
      </div>

      <div
        className={`px-3 py-3 border-t border-theme-border flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'}`}
      >
        {!isCollapsed && (
          <div>
            <p className="text-xs font-medium text-theme-text">
              {hasNpcServer ? 'System Online' : 'System Offline'}
            </p>
            <p className="text-[10px] text-gray-400 dark:text-slate-500">
              Ping: {pingMs !== null ? `${pingMs}ms` : '—'}
            </p>
          </div>
        )}
        <div className="flex items-center gap-1">
          {!isCollapsed && (
            <button
              onClick={onOpenTutorials}
              className={`${FOOTER_BUTTON_CLASS} text-theme-muted hover:text-primary dark:hover:text-primary`}
              title="Tutorials"
            >
              <span className="material-icons-round text-xl">school</span>
            </button>
          )}
          <button
            onClick={toggleTheme}
            className={`${FOOTER_BUTTON_CLASS} text-gray-500 dark:text-yellow-400`}
            title="Toggle Theme"
          >
            <span className="material-icons-round text-xl">
              {theme === 'dark' ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
}

function useToolShortcuts(tools: readonly ToolId[], onOpenTool: (tool: ToolId) => void): void {
  const handleKey = useStableCallback((e: KeyboardEvent) => {
    if (!e.ctrlKey || e.shiftKey || e.altKey || e.metaKey || !/^[1-9]$/.test(e.key)) return;
    const tool = tools[Number(e.key) - 1];
    if (!tool) return;
    e.preventDefault();
    onOpenTool(tool);
  });

  useEffect(() => {
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleKey]);
}

interface ToolButtonProps {
  readonly tool: ToolId;
  readonly isActive: boolean;
  readonly isCollapsed: boolean;
  readonly shortcut?: string;
  /** Unread count; 0 shows none. */
  readonly badge: number;
  readonly onClick: () => void;
}

function ToolButton({ tool, isActive, isCollapsed, shortcut, badge, onClick }: ToolButtonProps) {
  const { title, icon, color } = TOOLS[tool];
  return (
    <button
      onClick={onClick}
      data-tutorial={`tool-${tool}`}
      title={shortcut ? `${title} (${shortcut})` : title}
      className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'} px-2 py-2 rounded-lg transition-all ${
        isActive
          ? 'bg-primary/10 dark:bg-primary/20 text-primary'
          : 'hover:bg-hover-light dark:hover:bg-hover-dark/50 text-theme-text'
      }`}
    >
      <div className="relative">
        <span className={`material-icons-round text-xl ${isActive ? 'text-primary' : color}`}>
          {icon}
        </span>
        {badge > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] flex items-center justify-center bg-danger text-white text-[10px] font-bold rounded-full px-1 animate-pulse">
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </div>
      {!isCollapsed && <span className="text-sm font-medium truncate">{title}</span>}
    </button>
  );
}
