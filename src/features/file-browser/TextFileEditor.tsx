import { useEffect, useRef, useState } from 'react';
import type { OnMount } from '@monaco-editor/react';
import { CodeEditor } from '../../editor/CodeEditor';
import type * as Monaco from 'monaco-editor';
import { initializeGS2Editor } from '../../editor/setup';
import { useIsDarkMode } from '../../lib/use-dark-mode';
import { useStableCallback } from '../../lib/use-stable-callback';
import { editorLanguage } from './file-types';
import type { TextTab } from './saved-state';
import { ToolbarButton } from './ToolbarButton';
import { hasUnsavedChanges, type FileTabs } from './use-file-tabs';

const EDITOR_OPTIONS: Monaco.editor.IStandaloneEditorConstructionOptions = {
  fontSize: 14,
  fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
  fontLigatures: true,
  minimap: { enabled: true, maxColumn: 80 },
  wordWrap: 'on',
  lineNumbers: 'on',
  folding: true,
  bracketPairColorization: { enabled: true },
  autoClosingBrackets: 'always',
  autoClosingQuotes: 'always',
  scrollbar: {
    vertical: 'visible',
    horizontal: 'visible',
    verticalScrollbarSize: 10,
    horizontalScrollbarSize: 10,
  },
  smoothScrolling: true,
  cursorBlinking: 'smooth',
  cursorSmoothCaretAnimation: 'on',
  padding: { top: 8, bottom: 8 },
};

interface TextFileEditorProps {
  /** Render with the tab's path as `key`: the editor reads its content only when mounted. */
  tab: TextTab;
  tabs: FileTabs;
  onDownload: () => void;
}

export function TextFileEditor({ tab, tabs, onDownload }: TextFileEditorProps) {
  const { path } = tab;
  const { editText, keepViewState } = tabs;
  const [isSaving, setIsSaving] = useState(false);
  const [initialText] = useState(tab.text);
  const isDark = useIsDarkMode();
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const isModified = hasUnsavedChanges(tab);
  const canSave = isModified && !isSaving;

  const save = useStableCallback(async () => {
    if (isSaving) return;
    setIsSaving(true);
    await tabs.save(path, tab.text);
    setIsSaving(false);
  });

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => void save());
    if (tab.viewState) editor.restoreViewState(tab.viewState);
    editor.focus();
  };

  useEffect(
    () => () => {
      const viewState = editorRef.current?.saveViewState();
      if (viewState) keepViewState(path, viewState);
    },
    [path, keepViewState],
  );

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-theme-border bg-surface-light dark:bg-surface-dark">
        <div className="flex items-center gap-2">
          <span className="material-icons-round text-purple-500">description</span>
          <span className="text-sm font-medium text-theme-text">{tab.name}</span>
          {isModified && (
            <span className="w-2 h-2 rounded-full bg-warning" title="Unsaved changes" />
          )}
        </div>
        <div className="flex items-center gap-2">
          <ToolbarButton icon="download" title="Download" onClick={onDownload} />
          <button
            onClick={() => void save()}
            disabled={!canSave}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              canSave
                ? 'bg-primary text-white hover:bg-primary-dark'
                : 'bg-inset-light dark:bg-inset-dark text-gray-400 dark:text-slate-500 cursor-not-allowed'
            }`}
            title="Save (Ctrl+S)"
          >
            <span className={`material-icons-round text-sm ${isSaving ? 'animate-spin' : ''}`}>
              {isSaving ? 'sync' : 'save'}
            </span>
            Save
          </button>
        </div>
      </div>
      <div className="flex-1 min-h-0">
        <CodeEditor
          height="100%"
          language={editorLanguage(tab.name)}
          theme={isDark ? 'gs2-dark' : 'gs2-light'}
          defaultValue={initialText}
          beforeMount={initializeGS2Editor}
          onMount={handleMount}
          onChange={(text) => editText(path, text ?? '')}
          options={EDITOR_OPTIONS}
        />
      </div>
    </div>
  );
}
