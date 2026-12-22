import React from 'react';
import { ModalBackdrop } from '../../components/ModalBackdrop';
import { CodeEditor } from '../../editor/CodeEditor';

export const CustomCssEditorDialog: React.FC<{
  path: string;
  content: string;
  saving: boolean;
  applyOnSave: boolean;
  onChange: (content: string) => void;
  onSave: () => void;
  onClose: () => void;
}> = ({ path, content, saving, applyOnSave, onChange, onSave, onClose }) => (
  <ModalBackdrop
    onBackdropClick={onClose}
    className="fixed inset-0 bg-black/50 flex items-center justify-center z-[10000]"
  >
    <div
      className="bg-background-light dark:bg-background-dark rounded-xl shadow-2xl w-full max-w-3xl mx-4 flex flex-col max-h-[80vh]"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-theme-border">
        <div className="flex items-center gap-2">
          <span className="material-icons-round text-primary">css</span>
          <h3 className="font-medium text-theme-text">custom.css</h3>
          <span className="text-xs text-gray-400 dark:text-slate-500 font-mono">{path}</span>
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
          height="500px"
          language="css"
          theme={document.documentElement.classList.contains('dark') ? 'vs-dark' : 'vs'}
          value={content}
          onChange={(value) => onChange(value ?? '')}
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            lineNumbers: 'on',
            scrollBeyondLastLine: false,
            wordWrap: 'on',
            tabSize: 4,
            automaticLayout: true,
          }}
        />
      </div>
      <div className="px-4 py-3 border-t border-theme-border flex items-center justify-between">
        <p className="text-xs text-gray-400 dark:text-slate-500">
          {applyOnSave
            ? 'Saving will apply changes immediately'
            : 'Enable Custom CSS to see changes'}
        </p>
        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-sm font-medium rounded border border-input-light dark:border-input-dark hover:bg-hover-light dark:hover:bg-hover-dark text-theme-muted"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={saving}
            className="px-3 py-1.5 text-sm font-medium rounded bg-primary hover:bg-primary-dark text-white disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  </ModalBackdrop>
);
