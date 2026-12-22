import { useState, type ReactNode } from 'react';
import { loadCollapsedSections, saveCollapsedSections } from './command-storage';

interface CommandSectionProps {
  /** Under which the collapsed state is stored. */
  readonly id: string;
  readonly icon: string;
  readonly iconColor: string;
  readonly title: string;
  readonly count: number;
  readonly badge?: string;
  /** Hidden while collapsed. */
  readonly action?: ReactNode;
  readonly children: ReactNode;
}

/** A collapsible group in the commands dialog. */
export function CommandSection({
  id,
  icon,
  iconColor,
  title,
  count,
  badge,
  action,
  children,
}: CommandSectionProps) {
  const [isCollapsed, setIsCollapsed] = useState(() => loadCollapsedSections()[id] ?? false);

  const toggle = () => {
    setIsCollapsed(!isCollapsed);
    saveCollapsedSections({ ...loadCollapsedSections(), [id]: !isCollapsed });
  };

  return (
    <div>
      <div
        className="flex items-center gap-2 py-2 px-1 cursor-pointer select-none"
        onClick={toggle}
      >
        <span
          className={`material-icons-round text-sm ${iconColor} transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
        >
          expand_more
        </span>
        <span className={`material-icons-round text-sm ${iconColor}`}>{icon}</span>
        <h4 className="text-xs font-semibold text-theme-muted uppercase tracking-wider">{title}</h4>
        <span className="text-[10px] text-gray-400 dark:text-slate-500">({count})</span>
        {badge && (
          <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
            {badge}
          </span>
        )}
        <div className="flex-1" />
        {action && !isCollapsed && <div onClick={(e) => e.stopPropagation()}>{action}</div>}
      </div>
      {!isCollapsed && <div className="space-y-1.5 ml-1">{children}</div>}
    </div>
  );
}
