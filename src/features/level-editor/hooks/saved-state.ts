/** What the editor hands to its parent, which passes it back when the editor is shown again. */
export interface LevelEditorSavedState {
  /** Server path of the focused level, such as `levels/town.nw`. */
  path: string;
  /** Base64 of the level file, including unsaved edits. */
  content: string;
  modified: boolean;
}
