/** Script kinds as the editor and popups name them. Sync uses folder names: see `ScriptType`. */
export type ScriptKind = 'weapon' | 'class' | 'npc';

export interface PopupScript {
  readonly popupId: string;
  readonly type: ScriptKind;
  readonly name: string;
  readonly script: string;
  /** Text last loaded from or saved to the server. */
  readonly serverScript: string;
  /** Weapon icon; other kinds have none. */
  readonly image?: string;
}
