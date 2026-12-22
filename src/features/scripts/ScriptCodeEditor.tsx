import { useEffect, useMemo, useRef } from 'react';
import type { BeforeMount, OnMount } from '@monaco-editor/react';
import { CodeEditor } from '../../editor/CodeEditor';
import type * as Monaco from 'monaco-editor';
import type { ScriptKind } from '../../../shared/scripts';
import { initializeGS2Editor } from '../../editor/setup';
import { scriptModelPath, trackScriptModels } from '../../editor/script-models';
import { useStableCallback } from '../../lib/use-stable-callback';
import { scriptEditorOptions, type EditorSettings } from './editor-options';
import { lintToMarkers } from './gs2-markers';
import { useIsDarkMode } from '../../lib/use-dark-mode';

/** Owner id under which Monaco keeps the linter's markers apart from other sources. */
const MARKER_OWNER = 'gs2';
const LINT_DELAY_MS = 400;

type ViewState = Monaco.editor.ICodeEditorViewState;

export interface CursorInfo {
  line: number;
  column: number;
  /** Undefined without a selection. */
  selection?: { characters: number; lines: number };
}

interface ScriptCodeEditorProps {
  kind: ScriptKind;
  name: string;
  /** Text to show on mount. The editor owns the text from then on and reports it by `onChange`. */
  initialText: string;
  readOnly: boolean;
  settings: EditorSettings;
  viewState?: ViewState | null;
  onViewStateChange?: (viewState: ViewState | null) => void;
  onChange: (text: string) => void;
  onCursorChange: (cursor: CursorInfo) => void;
  onSave: () => void;
  onClose?: () => void;
}

const prepareMonaco: BeforeMount = (monaco) => {
  initializeGS2Editor(monaco);
  trackScriptModels(monaco);
};

/**
 * A model kept from an earlier mount still holds the text it had then, and `defaultValue` only
 * applies to new models. The replacement is an edit rather than `setValue`, so it can be undone.
 */
function showText(editor: Monaco.editor.IStandaloneCodeEditor, text: string, readOnly: boolean) {
  const model = editor.getModel();
  if (!model || model.getValue() === text) return;
  if (readOnly) {
    model.setValue(text);
    return;
  }
  editor.executeEdits('', [{ range: model.getFullModelRange(), text, forceMoveMarkers: true }]);
  editor.pushUndoStop();
}

function describeSelection(
  editor: Monaco.editor.IStandaloneCodeEditor,
  selection: Monaco.Selection,
): CursorInfo['selection'] {
  if (selection.isEmpty()) return undefined;
  const text = editor.getModel()?.getValueInRange(selection) ?? '';
  return { characters: text.length, lines: text.split('\n').length };
}

export function ScriptCodeEditor({
  kind,
  name,
  initialText,
  readOnly,
  settings,
  viewState,
  onViewStateChange,
  onChange,
  onCursorChange,
  onSave,
  onClose,
}: ScriptCodeEditorProps) {
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);
  const lintTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const isDark = useIsDarkMode();
  const options = useMemo(() => scriptEditorOptions(settings, readOnly), [settings, readOnly]);

  // Monaco keeps the commands and listeners of the first mount, so they call the latest props.
  const save = useStableCallback(onSave);
  const close = useStableCallback(() => onClose?.());
  const reportCursor = useStableCallback(onCursorChange);

  const lint = () => {
    const model = editorRef.current?.getModel();
    const monaco = monacoRef.current;
    if (!model || !monaco) return;
    const markers = lintToMarkers(model.getValue(), monaco.MarkerSeverity);
    monaco.editor.setModelMarkers(model, MARKER_OWNER, markers);
  };

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    showText(editor, initialText, readOnly);
    lint();

    editor.onDidChangeCursorSelection(({ selection }) => {
      const { lineNumber, column } = selection.getPosition();
      reportCursor({ line: lineNumber, column, selection: describeSelection(editor, selection) });
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, save);
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyW, close);

    if (viewState) editor.restoreViewState(viewState);
    editor.focus();
  };

  const leave = useStableCallback(() => {
    clearTimeout(lintTimerRef.current);
    const editor = editorRef.current;
    if (!editor) return;
    onViewStateChange?.(editor.saveViewState());
    const model = editor.getModel();
    if (model) monacoRef.current?.editor.setModelMarkers(model, MARKER_OWNER, []);
  });
  useEffect(() => leave, [leave]);

  const handleChange = (text = '') => {
    onChange(text);
    clearTimeout(lintTimerRef.current);
    lintTimerRef.current = setTimeout(lint, LINT_DELAY_MS);
  };

  return (
    <CodeEditor
      height="100%"
      language="gs2"
      path={scriptModelPath(kind, name)}
      keepCurrentModel
      // Not `value`: a controlled editor can replace its text while the user types, which
      // resets the scroll position.
      defaultValue={initialText}
      theme={isDark ? 'gs2-dark' : 'gs2-light'}
      options={options}
      beforeMount={prepareMonaco}
      onMount={handleMount}
      onChange={handleChange}
    />
  );
}
