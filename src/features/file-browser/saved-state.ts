import type * as Monaco from 'monaco-editor';

interface OpenFile {
  /** Full server path; it also identifies the tab. */
  path: string;
  name: string;
}

export interface ImageTab extends OpenFile {
  type: 'image';
  /** Base64 file contents. */
  data: string;
}

export interface TextTab extends OpenFile {
  type: 'text';
  /** The text as last loaded from or saved to the server. */
  savedText: string;
  /** The text as edited. */
  text: string;
  /** Cursor, scroll position and folding, kept while another tab is shown. */
  viewState?: Monaco.editor.ICodeEditorViewState;
}

export type FileTab = ImageTab | TextTab;

/** Panel state that the app keeps while another tool is shown, which unmounts the panel. */
export interface FileBrowserSavedState {
  currentPath: string;
  expandedFolders: string[];
  scrollTop: number;
  localRootPath: string;
  localCurrentPath: string;
  localExpandedFolders: string[];
  localScrollTop: number;
  openTabs: FileTab[];
  /** Path of the open tab, or null for the file list. */
  activeTabPath: string | null;
  activityLog: string[];
  activityLogHeight: number;
  sidebar: SidebarLayout;
}

export interface SidebarLayout {
  serverCollapsed: boolean;
  localCollapsed: boolean;
  /** Height of the server section in pixels, or null to split the sidebar evenly. */
  serverHeight: number | null;
}
