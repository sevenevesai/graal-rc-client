import { useEffect, useRef, useState } from 'react';
import type { editor } from 'monaco-editor';
import type { ScriptKind } from '../../../shared/scripts';
import { invoke } from '../../lib/ipc';
import { DEFAULT_EDITOR_SETTINGS, type EditorSettings } from './editor-options';
import { formatNpcFlags } from './npc-flags';
import { NpcFlagsEditor } from './NpcFlagsEditor';
import { ScriptCodeEditor, type CursorInfo } from './ScriptCodeEditor';
import { ScriptEditorToolbar, type ScriptViewMode } from './ScriptEditorToolbar';
import { useRemoteData } from '../../lib/use-remote-data';

export type { EditorSettings };

export interface ScriptEditorProps {
  scriptName: string;
  scriptType: ScriptKind;
  /** Text to open with. Later changes are ignored: the editor owns the text once mounted. */
  initialScript?: string;
  /**
   * Last server copy, the baseline for the modified marker. Defaults to `initialScript`; pass it
   * when the tab can remount with unsaved edits as `initialScript`.
   */
  originalScript?: string;
  weaponImage?: string;
  /**
   * Resolve `false` when nothing was saved (conflict dialog cancelled, server refused), so the
   * editor stays marked as modified. Anything else means saved.
   */
  onSave?: (script: string, weaponImage?: string) => void | boolean | Promise<void | boolean>;
  onChange?: (script: string) => void;
  onClose?: () => void;
  readOnly?: boolean;
  /** Scroll and cursor position from the last mount. */
  viewState?: editor.ICodeEditorViewState | null;
  onViewStateChange?: (viewState: editor.ICodeEditorViewState | null) => void;
  editorSettings?: EditorSettings;

  /** NPCs only, as are all props below. */
  viewMode?: ScriptViewMode;
  /** Without it the editor offers no flags view. */
  onViewModeChange?: (mode: ScriptViewMode) => void;
  /** Live flags text, one `key=value` per line. The owner keeps it up to date from `onFlagsChange`. */
  flags?: string;
  flagsLoaded?: boolean;
  onFlagsChange?: (flags: string) => void;
  onSaveFlags?: (flags: string) => void | Promise<void>;
  flagsModified?: boolean;
  flagsViewState?: editor.ICodeEditorViewState | null;
  onFlagsViewStateChange?: (viewState: editor.ICodeEditorViewState | null) => void;
}

/** GS2 editor for one weapon, class or NPC, with a second view for an NPC's flags. */
export function ScriptEditorPanel(props: ScriptEditorProps) {
  // Per-script state must not leak when the owner swaps scripts without remounting.
  return <ScriptEditor key={`${props.scriptType}:${props.scriptName}`} {...props} />;
}

function ScriptEditor({
  scriptName,
  scriptType,
  initialScript = '',
  originalScript = initialScript,
  weaponImage = '',
  onSave,
  onChange,
  onClose,
  readOnly = false,
  viewState,
  onViewStateChange,
  editorSettings = DEFAULT_EDITOR_SETTINGS,
  viewMode = 'script',
  onViewModeChange,
  flags = '',
  flagsLoaded = false,
  onFlagsChange,
  onSaveFlags,
  flagsModified = false,
  flagsViewState,
  onFlagsViewStateChange,
}: ScriptEditorProps) {
  const textRef = useRef(initialScript);
  const savedTextRef = useRef(originalScript);
  const [isTextModified, setIsTextModified] = useState(initialScript !== originalScript);
  const [image, setImage] = useState(weaponImage);
  const [savedImage, setSavedImage] = useState(weaponImage);
  const [isSaving, setIsSaving] = useState(false);
  const [cursor, setCursor] = useState<CursorInfo>({ line: 1, column: 1 });
  const npcFlags = useNpcFlags(scriptName, flagsLoaded ? flags : null, onFlagsChange);

  const isWeapon = scriptType === 'weapon';
  const isScriptModified = isTextModified || image !== savedImage;

  const needsFlags = scriptType === 'npc' && viewMode === 'flags' && !flagsLoaded;
  const { load: loadFlags } = npcFlags;
  useEffect(() => {
    if (needsFlags) void loadFlags();
  }, [needsFlags, loadFlags]);

  const updateText = (text: string) => {
    textRef.current = text;
    setIsTextModified(text !== savedTextRef.current);
    onChange?.(text);
  };

  const saveScript = async () => {
    const text = textRef.current;
    if ((await onSave?.(text, isWeapon ? image : undefined)) === false) return;
    savedTextRef.current = text;
    setIsTextModified(textRef.current !== text);
    setSavedImage(image);
  };

  const save = async () => {
    if (readOnly || isSaving) return;
    setIsSaving(true);
    try {
      await (viewMode === 'flags' ? onSaveFlags?.(flags) : saveScript());
    } catch (error) {
      console.error(`Failed to save ${scriptType} ${scriptName}:`, error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      data-panel="script-editor"
      className="flex flex-col h-full bg-background-light dark:bg-background-dark"
    >
      <ScriptEditorToolbar
        kind={scriptType}
        name={scriptName}
        viewMode={viewMode}
        onViewModeChange={scriptType === 'npc' ? onViewModeChange : undefined}
        isScriptModified={isScriptModified}
        areFlagsModified={flagsModified}
        image={isWeapon && viewMode === 'script' ? { value: image, onChange: setImage } : undefined}
        readOnly={readOnly}
        isSaving={isSaving}
        onSave={() => void save()}
        onClose={onClose}
      />

      <div className="flex-1 min-h-0">
        {viewMode === 'flags' ? (
          <NpcFlagsEditor
            initialText={flags}
            isLoading={npcFlags.isLoading}
            error={npcFlags.error}
            onRetry={() => void loadFlags()}
            readOnly={readOnly}
            settings={editorSettings}
            viewState={flagsViewState}
            onViewStateChange={onFlagsViewStateChange}
            onChange={onFlagsChange}
            onSave={() => void save()}
            onClose={onClose}
          />
        ) : (
          <ScriptCodeEditor
            kind={scriptType}
            name={scriptName}
            initialText={textRef.current}
            readOnly={readOnly}
            settings={editorSettings}
            viewState={viewState}
            onViewStateChange={onViewStateChange}
            onChange={updateText}
            onCursorChange={setCursor}
            onSave={() => void save()}
            onClose={onClose}
          />
        )}
      </div>

      <StatusBar
        cursor={cursor}
        language={viewMode === 'flags' ? 'Flags' : 'GS2'}
        tabSize={viewMode === 'flags' ? undefined : editorSettings.tabSize}
      />
    </div>
  );
}

function useNpcFlags(npcName: string, initial: string | null, onLoaded?: (flags: string) => void) {
  return useRemoteData(
    async () => {
      const result = await invoke('get-npc-flags', { name: npcName });
      if (!result.success) throw new Error(result.error);
      return formatNpcFlags(result.flags);
    },
    { initial, onLoaded },
  );
}

interface StatusBarProps {
  cursor: CursorInfo;
  language: string;
  tabSize?: number;
}

function StatusBar({ cursor, language, tabSize }: StatusBarProps) {
  return (
    <div className="flex items-center justify-between px-4 py-1.5 bg-surface-light dark:bg-surface-dark border-t border-theme-border text-xs text-gray-500 dark:text-slate-500">
      <div className="flex items-center gap-4">
        <span>
          Ln {cursor.line}, Col {cursor.column}
        </span>
        {cursor.selection && (
          <span className="text-info">
            ({cursor.selection.characters} chars, {cursor.selection.lines} lines selected)
          </span>
        )}
      </div>
      <div className="flex items-center gap-4">
        <span>{language}</span>
        <span>UTF-8</span>
        {tabSize !== undefined && <span>Spaces: {tabSize}</span>}
      </div>
    </div>
  );
}
