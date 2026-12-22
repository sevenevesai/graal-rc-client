import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CodeDiffEditor } from '../../editor/CodeEditor';
import type { editor } from 'monaco-editor';
import { useIsDarkMode } from '../../lib/use-dark-mode';

interface ScriptConflictDialogProps {
  isOpen: boolean;
  scriptName: string;
  /** Current server version, in the left pane. */
  serverScript: string;
  /** The user's unsaved version, in the right pane. */
  userScript: string;
  onOverwrite: () => void;
  onCancel: () => void;
}

const DIFF_OPTIONS: editor.IDiffEditorConstructionOptions = {
  readOnly: true,
  originalEditable: false,
  renderSideBySide: true,
  fontSize: 13,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  wordWrap: 'on',
  renderWhitespace: 'boundary',
};

/** Shown when a script changed on the server between opening and saving it. */
export function ScriptConflictDialog({ isOpen, ...props }: ScriptConflictDialogProps) {
  return isOpen ? createPortal(<OpenConflictDialog {...props} />, document.body) : null;
}

function OpenConflictDialog({
  scriptName,
  serverScript,
  userScript,
  onOverwrite,
  onCancel,
}: Omit<ScriptConflictDialogProps, 'isOpen'>) {
  const isDark = useIsDarkMode();
  const isLaidOut = useIsLaidOut();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      onCancel();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black/60 p-4">
      <div className="bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl flex flex-col w-full max-w-5xl h-[80vh]">
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-theme-border flex-shrink-0">
          <div>
            <h3 className="text-lg font-semibold text-theme-text">Save Conflict — {scriptName}</h3>
            <p className="text-sm text-theme-muted mt-1">
              Someone changed this script on the server since you opened it. Left pane shows the
              current server version; right pane shows your edits. Overwriting will replace the
              server copy with your version.
            </p>
          </div>
          <button
            onClick={onCancel}
            className="flex-shrink-0 text-theme-muted hover:text-theme-text transition-colors mt-0.5"
            aria-label="Close"
          >
            <span className="material-icons text-xl">close</span>
          </button>
        </div>

        <div className="flex-1 relative min-h-0">
          {isLaidOut && (
            <CodeDiffEditor
              height="100%"
              language="plaintext"
              theme={isDark ? 'vs-dark' : 'vs'}
              original={serverScript}
              modified={userScript}
              // Monaco throws "TextModel got disposed before DiffEditorWidget model got reset"
              // when the models go away together with the editor.
              keepCurrentOriginalModel
              keepCurrentModifiedModel
              options={DIFF_OPTIONS}
            />
          )}
        </div>

        <div className="flex justify-end gap-3 px-6 py-4 border-t border-theme-border flex-shrink-0">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-theme-muted hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onOverwrite}
            className="px-4 py-2 text-sm text-white bg-danger hover:opacity-90 rounded-lg transition-colors"
          >
            Overwrite server copy
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * False until the dialog has been laid out. Monaco measures its container once on mount, and with
 * word wrap a width near zero puts every character on its own line.
 */
function useIsLaidOut(): boolean {
  const [isLaidOut, setIsLaidOut] = useState(false);
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setIsLaidOut(true));
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return isLaidOut;
}
