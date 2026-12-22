import type { editor } from 'monaco-editor';
import { invoke } from '../../lib/ipc';
import { NamedScriptPanel, type NamedScriptSource } from './NamedScriptPanel';
import { SCRIPT_KINDS } from './script-kinds';
import type { ScriptListState } from './ScriptListPanel';

export interface ClassInfo {
  name: string;
}

export interface OpenClass extends ClassInfo {
  /** Live editor text. */
  script: string;
  /** Baseline for the save-conflict check; see `OpenWeapon.serverScript`. */
  serverScript?: string;
  isModified: boolean;
  viewState?: editor.ICodeEditorViewState | null;
}

export type ClassesPanelCachedState = ScriptListState;

interface ClassesPanelProps {
  openClasses?: OpenClass[];
  activeClass?: string;
  onOpenClass?: (cls: ClassInfo) => void;
  /** An already open class was clicked. */
  onSelectClass?: (className: string) => void;
  /** The class was deleted, so its tab has to go. */
  onCloseClass?: (className: string) => void;
  cachedState?: ClassesPanelCachedState;
  onStateChange?: (state: ClassesPanelCachedState) => void;
}

const CLASSES: NamedScriptSource = {
  panelId: 'classes',
  labels: { title: 'Classes', singular: 'Class', plural: 'classes' },
  icon: SCRIPT_KINDS.class.icon,
  color: SCRIPT_KINDS.class.color,
  namePlaceholder: 'e.g., MyClass',
  list: async () => {
    const result = await invoke('get-class-list');
    if (!result.success) throw new Error(result.error);
    return result.classes.map((name) => ({ name }));
  },
  create: (name) => invoke('create-class', { name }),
  remove: (name) => invoke('delete-class', { name }),
};

export function ClassesPanel({
  openClasses = [],
  activeClass,
  onOpenClass,
  onSelectClass,
  onCloseClass,
  cachedState,
  onStateChange,
}: ClassesPanelProps) {
  return (
    <NamedScriptPanel
      source={CLASSES}
      openScripts={openClasses}
      activeName={activeClass}
      onOpen={onOpenClass}
      onSelect={onSelectClass}
      onClose={onCloseClass}
      cachedState={cachedState}
      onStateChange={onStateChange}
    />
  );
}
