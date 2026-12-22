import type { editor } from 'monaco-editor';
import { invoke } from '../../lib/ipc';
import { NamedScriptPanel, type NamedScriptSource } from './NamedScriptPanel';
import { SCRIPT_KINDS } from './script-kinds';
import type { ScriptListState } from './ScriptListPanel';

export interface WeaponInfo {
  name: string;
  image?: string;
}

export interface OpenWeapon extends WeaponInfo {
  /** Live editor text. */
  script: string;
  /**
   * Text last loaded from or saved to the server, the baseline for the save-conflict check. It
   * must never follow the live text. Undefined when unknown (a tab docked back from its own
   * window), which turns the check off for that tab.
   */
  serverScript?: string;
  isModified: boolean;
  viewState?: editor.ICodeEditorViewState | null;
}

export type WeaponsPanelCachedState = ScriptListState;

interface WeaponsPanelProps {
  openWeapons?: OpenWeapon[];
  activeWeapon?: string;
  onOpenWeapon?: (weapon: WeaponInfo) => void;
  /** An already open weapon was clicked. */
  onSelectWeapon?: (weaponName: string) => void;
  /** The weapon was deleted, so its tab has to go. */
  onCloseWeapon?: (weaponName: string) => void;
  cachedState?: WeaponsPanelCachedState;
  onStateChange?: (state: WeaponsPanelCachedState) => void;
}

const WEAPONS: NamedScriptSource = {
  panelId: 'weapons',
  labels: { title: 'Weapons', singular: 'Weapon', plural: 'weapons' },
  icon: SCRIPT_KINDS.weapon.icon,
  color: SCRIPT_KINDS.weapon.color,
  namePlaceholder: 'e.g., -My Weapon',
  list: async () => {
    const result = await invoke('get-weapon-list');
    if (!result.success) throw new Error(result.error);
    return result.weapons.filter((name) => name.trim()).map((name) => ({ name }));
  },
  create: (name) => invoke('create-weapon', { name }),
  remove: (name) => invoke('delete-weapon', { name }),
};

export function WeaponsPanel({
  openWeapons = [],
  activeWeapon,
  onOpenWeapon,
  onSelectWeapon,
  onCloseWeapon,
  cachedState,
  onStateChange,
}: WeaponsPanelProps) {
  return (
    <NamedScriptPanel
      source={WEAPONS}
      openScripts={openWeapons}
      activeName={activeWeapon}
      onOpen={onOpenWeapon}
      onSelect={onSelectWeapon}
      onClose={onCloseWeapon}
      cachedState={cachedState}
      onStateChange={onStateChange}
    />
  );
}
