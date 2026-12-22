import React from 'react';
import { createPortal } from 'react-dom';

interface SyncDialogProps {
  title: string;
  subtitle?: string;
  widthClass?: string;
  confirmText: string;
  confirmClass: string;
  canConfirm: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children: React.ReactNode;
}

/** Frame of the setup dialogs. A click outside does not close it, so no input is lost. */
export const SyncDialog: React.FC<SyncDialogProps> = ({
  title,
  subtitle,
  widthClass = 'max-w-md',
  confirmText,
  confirmClass,
  canConfirm,
  onConfirm,
  onCancel,
  children,
}) =>
  createPortal(
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div
        className={`bg-background-light dark:bg-background-dark rounded-lg shadow-xl w-full mx-4 ${widthClass}`}
      >
        <div className="px-4 py-3 border-b border-theme-border">
          <h3 className="font-medium text-theme-text">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>
        <div className="p-4 space-y-4">{children}</div>
        <div className="px-4 py-3 border-t border-theme-border flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-theme-muted hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={!canConfirm}
            className={`px-4 py-2 text-sm text-white rounded-lg disabled:opacity-50 ${confirmClass}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
