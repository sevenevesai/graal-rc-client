import type { editor } from 'monaco-editor';

/** The fields every open weapon, class and NPC tab has in common. */
export interface ScriptTab {
  name: string;
  /** Live editor text. */
  script: string;
  /**
   * Text last loaded from or saved to the server, the baseline for "modified" and for the conflict
   * check before a save. Undefined when unknown.
   */
  serverScript?: string;
  isModified: boolean;
  /** Weapon icon; other kinds have none. */
  image?: string;
  /** Scroll and cursor position from when the tab was last on screen. */
  viewState?: editor.ICodeEditorViewState | null;
}

export interface ScriptTabs<T extends ScriptTab> {
  readonly tabs: T[];
  /** Name of the tab on screen; null shows the list of all scripts. */
  readonly active: string | null;
}

export function findTab<T extends ScriptTab>({ tabs }: ScriptTabs<T>, name: string): T | undefined {
  return tabs.find((tab) => tab.name === name);
}

/** Open and show `tab`. A tab that is already open wins, because it may hold unsaved edits. */
export function openTab<T extends ScriptTab>(state: ScriptTabs<T>, tab: T): ScriptTabs<T> {
  const tabs = findTab(state, tab.name) ? state.tabs : [...state.tabs, tab];
  return { tabs, active: tab.name };
}

/** Close a tab. When it was on screen, the last remaining tab takes its place. */
export function closeTab<T extends ScriptTab>(state: ScriptTabs<T>, name: string): ScriptTabs<T> {
  const tabs = state.tabs.filter((tab) => tab.name !== name);
  const active = state.active === name ? (tabs.at(-1)?.name ?? null) : state.active;
  return { tabs, active };
}

export function changeTab<T extends ScriptTab>(
  state: ScriptTabs<T>,
  name: string,
  change: (tab: T) => T,
): ScriptTabs<T> {
  return { ...state, tabs: state.tabs.map((tab) => (tab.name === name ? change(tab) : tab)) };
}

export function withEdit<T extends ScriptTab>(tab: T, script: string): T {
  const isModified = tab.serverScript === undefined || script !== tab.serverScript;
  return { ...tab, script, isModified };
}

/** `script` is what was sent; the user may have typed more while the save was on its way. */
export function withSaved<T extends ScriptTab>(tab: T, script: string): T {
  return { ...tab, serverScript: script, isModified: tab.script !== script };
}
