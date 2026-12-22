import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { placeInViewport } from './menu-position';

export interface ContextMenuItem {
  id: string;
  label?: string;
  icon?: string;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
  divider?: boolean;
}

interface SmartContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

/** Context menu at (x, y) that moves itself back inside the window. Closes on outside click or Escape. */
export const SmartContextMenu: React.FC<SmartContextMenuProps> = ({ x, y, items, onClose }) => {
  const [position, setPosition] = useState({ x, y });
  const menuRef = useRef<HTMLDivElement>(null);
  const [isPositioned, setIsPositioned] = useState(false);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    // Listening immediately would let the click that opened the menu close it.
    const timeoutId = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }, 10);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    if (!menuRef.current) return;
    const { width, height } = menuRef.current.getBoundingClientRect();
    setPosition(
      placeInViewport(
        { x, y },
        { width, height },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    );
    setIsPositioned(true);
  }, [x, y]);

  const content = (
    <div
      ref={menuRef}
      className="fixed bg-surface-light dark:bg-surface-dark rounded-lg shadow-xl border border-theme-border py-1 z-[9999] min-w-[160px]"
      style={{
        left: position.x,
        top: position.y,
        opacity: isPositioned ? 1 : 0, // hidden until measured, to avoid a flash at the unadjusted spot
        transition: 'opacity 0.05s',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {items.map((item, index) => {
        if (item.divider) {
          return (
            <div
              key={item.id || `divider-${index}`}
              className="h-px bg-gray-200 dark:bg-slate-700 my-1"
            />
          );
        }
        return (
          <button
            key={item.id}
            onClick={() => {
              if (!item.disabled) item.onClick?.();
              onClose();
            }}
            disabled={item.disabled}
            className={`w-full px-4 py-2 text-left text-sm flex items-center gap-2 transition-colors ${
              item.disabled
                ? 'text-gray-400 dark:text-slate-500 cursor-not-allowed'
                : item.danger
                  ? 'text-danger hover:bg-danger/10'
                  : 'text-theme-text hover:bg-hover-light dark:hover:bg-hover-dark'
            }`}
          >
            {item.icon && (
              <span
                className={`material-icons-round text-lg ${
                  item.disabled
                    ? ''
                    : item.danger
                      ? 'text-danger'
                      : 'text-gray-400 dark:text-slate-500'
                }`}
              >
                {item.icon}
              </span>
            )}
            {item.label}
          </button>
        );
      })}
    </div>
  );

  return createPortal(content, document.body);
};
