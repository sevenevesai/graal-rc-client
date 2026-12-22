import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ModalBackdrop } from './ModalBackdrop';

const INPUT_CLASS =
  'w-full px-4 py-2 bg-inset-light dark:bg-inset-dark border border-input-light dark:border-input-dark rounded-lg text-theme-text focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary';

const FOCUS_DELAY_MS = 50;

interface InputDialogProps {
  isOpen: boolean;
  title: string;
  label: string;
  placeholder?: string;
  defaultValue?: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
  /** Adds a second field; `onConfirm` then receives both values joined as `first|second`. */
  secondLabel?: string;
  secondPlaceholder?: string;
  secondDefaultValue?: string;
}

/** Replaces `window.prompt`, which Electron renderers do not support. Confirming needs a non-empty first value. */
export const InputDialog: React.FC<InputDialogProps> = ({
  isOpen,
  title,
  label,
  placeholder = '',
  defaultValue = '',
  onConfirm,
  onCancel,
  secondLabel,
  secondPlaceholder = '',
  secondDefaultValue = '',
}) => {
  const [value, setValue] = useState('');
  const [secondValue, setSecondValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setValue(defaultValue);
      setSecondValue(secondDefaultValue);
      // The input is not mounted yet when the effect first runs.
      const timer = setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, FOCUS_DELAY_MS);
      return () => clearTimeout(timer);
    }
  }, [isOpen, defaultValue, secondDefaultValue]);

  const handleConfirm = useCallback(() => {
    if (value.trim()) {
      const result = secondLabel ? `${value.trim()}|${secondValue.trim()}` : value.trim();
      onConfirm(result);
    }
  }, [value, secondValue, secondLabel, onConfirm]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleConfirm();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    },
    [handleConfirm, onCancel],
  );

  if (!isOpen) return null;

  return (
    <ModalBackdrop onBackdropClick={onCancel}>
      <div
        className="bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl p-6 w-full max-w-md mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold text-theme-text mb-4">{title}</h3>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-theme-text mb-1">{label}</label>
            <input
              ref={inputRef}
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              autoFocus
              className={INPUT_CLASS}
            />
          </div>

          {secondLabel && (
            <div>
              <label className="block text-sm font-medium text-theme-text mb-1">
                {secondLabel}
              </label>
              <input
                type="text"
                value={secondValue}
                onChange={(e) => setSecondValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={secondPlaceholder}
                className={INPUT_CLASS}
              />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-theme-muted hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!value.trim()}
            className="px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Create
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
};
