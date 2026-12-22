import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HOOK_EVENTS, type HookEventName } from '../../../shared/automation';
import { EventBadge } from './EventBadge';
import { HOOK_EVENT_INFO } from './hook-events';

const MENU_GAP_PX = 4;
const GROUPS = [...new Set(HOOK_EVENTS.map((event) => HOOK_EVENT_INFO[event].group))];

interface EventPickerProps {
  value: HookEventName;
  onChange: (event: HookEventName) => void;
}

export const EventPicker: React.FC<EventPickerProps> = ({ value, onChange }) => {
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const isOpen = menuPosition !== null;

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setMenuPosition(null);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [isOpen]);

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const button = e.currentTarget.getBoundingClientRect();
    setMenuPosition(isOpen ? null : { top: button.bottom + MENU_GAP_PX, left: button.left });
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm rounded-lg border border-input-light dark:border-input-dark bg-surface-light dark:bg-surface-dark hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
      >
        <EventBadge event={value} />
        <span className="material-icons-round text-slate-400" style={{ fontSize: '16px' }}>
          {isOpen ? 'expand_less' : 'expand_more'}
        </span>
      </button>

      {menuPosition &&
        createPortal(
          <div
            ref={menuRef}
            className="fixed w-72 bg-background-light dark:bg-background-dark border border-theme-border rounded-xl shadow-xl overflow-hidden"
            style={{ ...menuPosition, zIndex: 9999 }}
          >
            <div className="max-h-[28rem] overflow-y-auto py-1">
              {GROUPS.map((group, i) => (
                <div key={group}>
                  {i > 0 && (
                    <div className="mx-3 border-t border-slate-100 dark:border-slate-800" />
                  )}
                  <div className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {group}
                  </div>
                  {HOOK_EVENTS.filter((event) => HOOK_EVENT_INFO[event].group === group).map(
                    (event) => (
                      <EventOption
                        key={event}
                        event={event}
                        isSelected={event === value}
                        onSelect={() => {
                          onChange(event);
                          setMenuPosition(null);
                        }}
                      />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};

interface EventOptionProps {
  event: HookEventName;
  isSelected: boolean;
  onSelect: () => void;
}

const EventOption: React.FC<EventOptionProps> = ({ event, isSelected, onSelect }) => {
  const { label, description, icon, badgeClass } = HOOK_EVENT_INFO[event];
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-left transition-colors ${
        isSelected
          ? 'bg-indigo-50 dark:bg-indigo-900/20'
          : 'hover:bg-slate-50 dark:hover:bg-slate-800'
      }`}
    >
      <span className={`inline-flex items-center justify-center w-6 h-6 rounded-md ${badgeClass}`}>
        <span className="material-icons-round" style={{ fontSize: '14px' }}>
          {icon}
        </span>
      </span>
      <div className="flex-1 min-w-0">
        <div
          className={`text-sm font-medium ${isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-theme-text'}`}
        >
          {label}
        </div>
        <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate">{description}</div>
      </div>
      {isSelected && (
        <span className="material-icons-round text-indigo-500" style={{ fontSize: '16px' }}>
          check
        </span>
      )}
    </button>
  );
};
