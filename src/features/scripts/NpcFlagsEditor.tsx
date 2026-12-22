import { useEffect, useMemo, useRef } from 'react';
import type { OnMount } from '@monaco-editor/react';
import { CodeEditor } from '../../editor/CodeEditor';
import type { editor as MonacoEditor } from 'monaco-editor';
import { useStableCallback } from '../../lib/use-stable-callback';
import { flagsEditorOptions, type EditorSettings } from './editor-options';
import { useIsDarkMode } from '../../lib/use-dark-mode';

type ViewState = MonacoEditor.ICodeEditorViewState;

interface NpcFlagsEditorProps {
  initialText: string;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  readOnly: boolean;
  settings: EditorSettings;
  viewState?: ViewState | null;
  onViewStateChange?: (viewState: ViewState | null) => void;
  onChange?: (text: string) => void;
  onSave: () => void;
  onClose?: () => void;
}

export function NpcFlagsEditor({
  initialText,
  isLoading,
  error,
  onRetry,
  readOnly,
  settings,
  viewState,
  onViewStateChange,
  onChange,
  onSave,
  onClose,
}: NpcFlagsEditorProps) {
  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
  const isDark = useIsDarkMode();
  const options = useMemo(() => flagsEditorOptions(settings, readOnly), [settings, readOnly]);
  const save = useStableCallback(onSave);
  const close = useStableCallback(() => onClose?.());

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, save);
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyW, close);
    if (viewState) editor.restoreViewState(viewState);
    editor.focus();
  };

  const leave = useStableCallback(() => {
    if (editorRef.current) onViewStateChange?.(editorRef.current.saveViewState());
  });
  useEffect(() => leave, [leave]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <span className="material-icons-round text-4xl text-primary animate-spin">refresh</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full">
        <span className="material-icons-round text-4xl text-danger mb-2">error</span>
        <p className="text-sm text-danger mb-4">{error}</p>
        <button
          onClick={onRetry}
          className="px-4 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <CodeEditor
      height="100%"
      language="plaintext"
      theme={isDark ? 'vs-dark' : 'vs'}
      defaultValue={initialText}
      options={options}
      onMount={handleMount}
      onChange={(text = '') => onChange?.(text)}
    />
  );
}
