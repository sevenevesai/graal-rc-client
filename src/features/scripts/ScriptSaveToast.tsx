import { useEffect, useRef, useState } from 'react';
import type { ScriptKind } from '../../../shared/scripts';
import { useStableCallback } from '../../lib/use-stable-callback';
import { errorLine } from './save-error-line';
import { SCRIPT_KINDS } from './script-kinds';

export interface ScriptSaveResult {
  id: string;
  scriptName: string;
  scriptType: ScriptKind;
  success: boolean;
  /** The first error, or a success message. */
  message: string;
  errors: string[];
  timestamp: Date;
}

interface ScriptSaveToastProps {
  notifications: ScriptSaveResult[];
  onDismiss: (id: string) => void;
  onDismissAll: () => void;
  onGoToLine?: (scriptName: string, scriptType: ScriptKind, line: number) => void;
}

const MAX_VISIBLE = 3;
const SUCCESS_VISIBLE_MS = 2500;
const ERROR_VISIBLE_MS = 5000;
/** An error stays at least this long after the pointer leaves it. */
const MIN_AFTER_HOVER_MS = 1000;
/** Length of the `animate-fade-out` animation in `tailwind.css`. */
const FADE_OUT_MS = 300;

/** Compiler output of recent script saves, newest at the bottom. */
export function ScriptSaveToast({
  notifications,
  onDismiss,
  onDismissAll,
  onGoToLine,
}: ScriptSaveToastProps) {
  if (notifications.length === 0) return null;

  const firstVisible = notifications.length - MAX_VISIBLE;
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      {notifications.length > 1 && (
        <button
          onClick={onDismissAll}
          className="text-xs text-theme-muted hover:text-gray-700 dark:hover:text-slate-300 flex items-center gap-1 px-2 py-1 bg-white/80 dark:bg-slate-800/80 rounded-lg shadow backdrop-blur-sm transition-colors"
        >
          <span className="material-icons-round text-sm">clear_all</span>
          Clear all ({notifications.length})
        </button>
      )}
      {notifications.map((notification, index) => (
        // Hidden ones stay mounted so that their time runs out as well.
        <Toast
          key={notification.id}
          notification={notification}
          isHidden={index < firstVisible}
          onDismiss={onDismiss}
          onGoToLine={onGoToLine}
        />
      ))}
    </div>
  );
}

interface ToastProps {
  notification: ScriptSaveResult;
  isHidden: boolean;
  onDismiss: (id: string) => void;
  onGoToLine?: ScriptSaveToastProps['onGoToLine'];
}

function Toast({ notification, isHidden, onDismiss, onGoToLine }: ToastProps) {
  const { id, scriptName, scriptType, success } = notification;
  const { isFadingOut, fadeOut, pause, resume } = useAutoDismiss(
    success ? SUCCESS_VISIBLE_MS : ERROR_VISIBLE_MS,
    () => onDismiss(id),
  );
  const kind = SCRIPT_KINDS[scriptType];

  if (isHidden) return null;

  return (
    <div
      className={isFadingOut ? 'animate-fade-out' : 'animate-slide-in-up'}
      // Errors take time to read; success has nothing to keep open.
      onMouseEnter={success ? undefined : pause}
      onMouseLeave={success ? undefined : resume}
    >
      <div
        className={`bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl border overflow-hidden w-80 ${
          success ? 'border-success/50' : 'border-danger/50'
        }`}
      >
        <div
          className={`flex items-center justify-between px-3 py-2 border-b border-theme-border ${
            success ? 'bg-success/10' : 'bg-danger/10'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`material-icons-round text-sm ${success ? 'text-success' : 'text-danger'}`}
            >
              {success ? 'check_circle' : 'error'}
            </span>
            <span className={`material-icons-round text-sm ${kind.color}`}>{kind.icon}</span>
            <span className="font-medium text-theme-text text-sm truncate" title={scriptName}>
              {scriptName}
            </span>
          </div>
          <button
            onClick={fadeOut}
            className="p-0.5 rounded hover:bg-hover-light dark:hover:bg-hover-dark text-gray-400 transition-colors shrink-0"
          >
            <span className="material-icons-round text-sm">close</span>
          </button>
        </div>

        <div className="px-3 py-2">
          {success ? (
            <p className="text-sm text-success">Script saved successfully</p>
          ) : (
            <SaveErrors
              notification={notification}
              onGoToLine={onGoToLine && ((line) => onGoToLine(scriptName, scriptType, line))}
            />
          )}
        </div>
      </div>
    </div>
  );
}

interface SaveErrorsProps {
  notification: ScriptSaveResult;
  onGoToLine?: (line: number) => void;
}

function SaveErrors({ notification: { message, errors }, onGoToLine }: SaveErrorsProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const firstLine = errorLine(errors[0] ?? '');
  const otherErrors = errors.slice(1);

  return (
    <div>
      <div className="flex items-start gap-2">
        <p className="text-sm text-danger break-words flex-1">{message}</p>
        {onGoToLine && firstLine !== null && (
          <button
            onClick={() => onGoToLine(firstLine)}
            className="shrink-0 px-2 py-0.5 text-xs bg-danger/20 text-danger rounded hover:bg-danger/30 transition-colors flex items-center gap-1"
            title="Go to line"
          >
            <span className="material-icons-round text-xs">arrow_forward</span>
            Ln {firstLine}
          </button>
        )}
      </div>

      {otherErrors.length > 0 && (
        <div className="mt-2">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-xs text-theme-muted hover:text-gray-700 dark:hover:text-slate-300 flex items-center gap-1 transition-colors"
          >
            <span className="material-icons-round text-sm">
              {isExpanded ? 'expand_less' : 'expand_more'}
            </span>
            {otherErrors.length} more error{otherErrors.length > 1 ? 's' : ''}
          </button>

          {isExpanded && (
            <ul className="mt-2 space-y-1.5 max-h-32 overflow-y-auto custom-scrollbar">
              {otherErrors.map((error, index) => {
                const line = errorLine(error);
                return (
                  <li
                    key={index}
                    className="flex items-start gap-2 text-xs text-danger break-words"
                  >
                    <span className="shrink-0">-</span>
                    <span className="flex-1">{error}</span>
                    {onGoToLine && line !== null && (
                      <button
                        onClick={() => onGoToLine(line)}
                        className="shrink-0 text-xs text-danger transition-colors"
                        title="Go to line"
                      >
                        Ln {line}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** Fade out and dismiss after `visibleMs`, not counting the time the pointer rests on the toast. */
function useAutoDismiss(visibleMs: number, onDismiss: () => void) {
  const [isPaused, setIsPaused] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const remainingMsRef = useRef(visibleMs);
  const dismiss = useStableCallback(onDismiss);

  useEffect(() => {
    if (isPaused || isFadingOut) return;
    const startedAt = Date.now();
    const timer = setTimeout(() => setIsFadingOut(true), remainingMsRef.current);
    return () => {
      clearTimeout(timer);
      const left = remainingMsRef.current - (Date.now() - startedAt);
      remainingMsRef.current = Math.max(left, MIN_AFTER_HOVER_MS);
    };
  }, [isPaused, isFadingOut]);

  useEffect(() => {
    if (!isFadingOut) return;
    const timer = setTimeout(dismiss, FADE_OUT_MS);
    return () => clearTimeout(timer);
  }, [isFadingOut, dismiss]);

  return {
    isFadingOut,
    fadeOut: () => setIsFadingOut(true),
    pause: () => setIsPaused(true),
    resume: () => setIsPaused(false),
  };
}
