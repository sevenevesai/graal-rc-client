import type { MouseEventHandler } from 'react';
import type { FileTab } from './saved-state';
import { hasUnsavedChanges, type FileTabs } from './use-file-tabs';

const TAB_ICONS: Record<FileTab['type'], { icon: string; color: string }> = {
  image: { icon: 'image', color: 'text-emerald-500' },
  text: { icon: 'description', color: 'text-info' },
};

const MIDDLE_BUTTON = 1;

interface TabProps {
  label: string;
  icon: string;
  iconColor: string;
  isActive: boolean;
  isModified?: boolean;
  onSelect: () => void;
  /** Absent for the file list, which cannot be closed. */
  onClose?: () => void;
}

function Tab(props: TabProps) {
  const { label, icon, iconColor, isActive, isModified, onSelect, onClose } = props;
  const closeWithMiddleButton: MouseEventHandler = (event) => {
    if (event.button === MIDDLE_BUTTON) onClose?.();
  };

  return (
    <div
      className={`group flex items-center gap-1.5 px-3 py-2 text-sm cursor-pointer border-b-2 -mb-px transition-colors whitespace-nowrap ${
        isActive
          ? 'border-primary text-primary bg-inset-light dark:bg-inset-dark/50'
          : 'border-transparent text-theme-muted hover:text-gray-700 dark:hover:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-700/30'
      }`}
      onClick={onSelect}
      onMouseDown={closeWithMiddleButton}
    >
      <span className={`material-icons-round text-base ${iconColor}`}>{icon}</span>
      <span className="max-w-[120px] truncate">{label}</span>
      {isModified && <span className="w-1.5 h-1.5 rounded-full bg-warning flex-shrink-0" />}
      {onClose && (
        <button
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
          className={`ml-1 p-0.5 rounded transition-all ${
            isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          } hover:bg-hover-light dark:hover:bg-hover-dark`}
          title="Close"
        >
          <span className="material-icons-round text-xs">close</span>
        </button>
      )}
    </div>
  );
}

export function FileTabBar({ tabs }: { tabs: FileTabs }) {
  return (
    <div className="flex items-center border-b border-theme-border bg-surface-light dark:bg-surface-dark px-2 overflow-x-auto no-scrollbar">
      <Tab
        label="Files"
        icon="folder"
        iconColor="text-purple-500"
        isActive={tabs.active === null}
        onSelect={() => tabs.activate(null)}
      />
      {tabs.tabs.map((tab) => (
        <Tab
          key={tab.path}
          label={tab.name}
          icon={TAB_ICONS[tab.type].icon}
          iconColor={TAB_ICONS[tab.type].color}
          isActive={tabs.active === tab}
          isModified={hasUnsavedChanges(tab)}
          onSelect={() => tabs.activate(tab.path)}
          onClose={() => tabs.requestClose(tab)}
        />
      ))}
    </div>
  );
}
