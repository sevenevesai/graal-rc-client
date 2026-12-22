import type { MouseEvent } from 'react';
import { useOverflowScroll } from '../lib/use-overflow-scroll';
import type { TabStrip, ToolTab } from './tool-tabs';

const SCROLL_STEP_PX = 200;
const MIDDLE_BUTTON = 1;

export function ToolTabs({ tabs, activeKey }: TabStrip) {
  const { ref, canScrollLeft, canScrollRight, scrollBy } = useOverflowScroll(
    tabs.length,
    SCROLL_STEP_PX,
  );

  return (
    <nav data-region="tabs" className="relative z-10 flex min-h-[40px] items-end">
      {canScrollLeft && <ScrollButton direction="left" onClick={() => scrollBy('left')} />}
      <div ref={ref} className="flex-1 flex px-2 space-x-1 overflow-x-auto no-scrollbar min-w-0">
        {tabs.map((tab) => (
          <TabItem key={tab.key} tab={tab} isActive={tab.key === activeKey} />
        ))}
      </div>
      {canScrollRight && <ScrollButton direction="right" onClick={() => scrollBy('right')} />}
    </nav>
  );
}

function TabItem({ tab, isActive }: { tab: ToolTab; isActive: boolean }) {
  const { label, onSelect, onClose, onPopOut } = tab;

  const closeOnMiddleClick = (e: MouseEvent) => {
    if (e.button !== MIDDLE_BUTTON) return;
    e.preventDefault();
    onClose?.();
  };

  return (
    <div
      className={`group flex items-center gap-1 px-3 h-9 text-sm font-medium border-b-2 rounded-t-lg transition-colors whitespace-nowrap cursor-pointer shrink-0 ${
        isActive
          ? 'border-primary text-primary bg-slate-800/60'
          : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-700/50'
      }`}
      onClick={onSelect}
      onMouseDown={closeOnMiddleClick}
    >
      <span className="select-none">{label}</span>
      {onPopOut && (
        <TabButton
          icon="open_in_new"
          title="Open in new window"
          visibility={
            isActive
              ? 'opacity-70 hover:opacity-100'
              : 'opacity-0 group-hover:opacity-70 hover:!opacity-100'
          }
          onClick={onPopOut}
        />
      )}
      {onClose && (
        <TabButton
          icon="close"
          title="Close tab"
          visibility={isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}
          onClick={onClose}
        />
      )}
    </div>
  );
}

function TabButton({
  icon,
  title,
  visibility,
  onClick,
}: {
  icon: string;
  title: string;
  visibility: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`p-0.5 rounded hover:bg-slate-600 transition-colors ${visibility}`}
      title={title}
    >
      <span className="material-icons-round text-sm">{icon}</span>
    </button>
  );
}

function ScrollButton({
  direction,
  onClick,
}: {
  direction: 'left' | 'right';
  onClick: () => void;
}) {
  const gradient = direction === 'left' ? 'bg-gradient-to-r' : 'bg-gradient-to-l';
  return (
    <button
      onClick={onClick}
      className={`shrink-0 w-8 h-9 flex items-center justify-center ${gradient} from-slate-900/90 to-transparent text-slate-400 hover:text-white transition-colors z-10`}
      title={`Scroll tabs ${direction}`}
    >
      <span className="material-icons-round text-lg">chevron_{direction}</span>
    </button>
  );
}
