import type { ScriptKind } from '../../../shared/scripts';

export const SCRIPT_KINDS: Readonly<
  Record<ScriptKind, { readonly label: string; readonly icon: string; readonly color: string }>
> = {
  weapon: { label: 'Weapon', icon: 'shield', color: 'text-teal-500' },
  class: { label: 'Class', icon: 'data_object', color: 'text-info' },
  npc: { label: 'NPC', icon: 'smart_toy', color: 'text-warning' },
};
