import React from 'react';
import { createPortal } from 'react-dom';

/**
 * Dimmed full-window layer rendered into `document.body`, so a dialog is not
 * clipped or re-stacked by its parent. Clicking the dim area, but not the
 * dialog, calls `onBackdropClick`.
 */
export const ModalBackdrop: React.FC<{
  onBackdropClick: () => void;
  /** Overrides the default centred, `z-[9999]` layout. */
  className?: string;
  children: React.ReactNode;
}> = ({
  onBackdropClick,
  className = 'fixed inset-0 z-[9999] flex items-center justify-center bg-black/50',
  children,
}) =>
  createPortal(
    <div
      className={className}
      onClick={(e) => {
        if (e.target === e.currentTarget) onBackdropClick();
      }}
    >
      {children}
    </div>,
    document.body,
  );
