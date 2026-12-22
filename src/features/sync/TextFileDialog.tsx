import { CodeEditor } from '../../editor/CodeEditor';
import React, { useState } from 'react';
import { ModalBackdrop } from '../../components/ModalBackdrop';
import { useIsDarkMode } from '../../lib/use-dark-mode';

const EDITOR_OPTIONS = {
  minimap: { enabled: false },
  fontSize: 13,
  lineNumbers: 'on',
  scrollBeyondLastLine: false,
  wordWrap: 'on',
  tabSize: 2,
  formatOnPaste: true,
  automaticLayout: true,
} as const;

const ACCENTS = {
  cyan: { icon: 'text-cyan-500', button: 'bg-cyan-500 hover:bg-cyan-600' },
  indigo: { icon: 'text-indigo-500', button: 'bg-indigo-500 hover:bg-indigo-600' },
};

interface TextFileDialogProps {
  fileName: string;
  language: string;
  initialContent: string;
  accent: keyof typeof ACCENTS;
  /** Resolves to why saving failed, or null. The dialog closes on success. */
  onSave: (content: string) => Promise<string | null>;
  onClose: () => void;
}

/** Edits a small settings file of the sync workspace. */
export const TextFileDialog: React.FC<TextFileDialogProps> = ({
  fileName,
  language,
  initialContent,
  accent,
  onSave,
  onClose,
}) => {
  const [content, setContent] = useState(initialContent);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isDark = useIsDarkMode();

  const save = async () => {
    setIsSaving(true);
    setError(null);
    const failure = await onSave(content);
    setIsSaving(false);
    if (failure === null) onClose();
    else setError(failure);
  };

  return (
    <ModalBackdrop
      onBackdropClick={onClose}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
    >
      <div className="bg-background-light dark:bg-background-dark rounded-xl shadow-2xl w-full max-w-2xl mx-4 flex flex-col max-h-[80vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-theme-border">
          <div className="flex items-center gap-2">
            <span className={`material-icons-round ${ACCENTS[accent].icon}`}>edit_note</span>
            <h3 className="font-medium text-theme-text">{fileName}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded"
          >
            <span className="material-icons-round">close</span>
          </button>
        </div>
        <div className="flex-1 min-h-0">
          <CodeEditor
            height="400px"
            language={language}
            theme={isDark ? 'vs-dark' : 'vs'}
            defaultValue={initialContent}
            onChange={(value) => {
              setContent(value ?? '');
              setError(null);
            }}
            options={EDITOR_OPTIONS}
          />
        </div>
        <div className="px-4 py-3 border-t border-theme-border flex items-center justify-between">
          {error ? (
            <p className="text-xs text-danger flex items-center gap-1">
              <span className="material-icons-round" style={{ fontSize: '14px' }}>
                error
              </span>
              {error}
            </p>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-sm font-medium rounded border border-input-light dark:border-input-dark hover:bg-hover-light dark:hover:bg-hover-dark text-theme-muted"
            >
              Cancel
            </button>
            <button
              onClick={() => void save()}
              disabled={isSaving}
              className={`px-3 py-1.5 text-sm font-medium rounded text-white disabled:opacity-50 ${ACCENTS[accent].button}`}
            >
              {isSaving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </ModalBackdrop>
  );
};
