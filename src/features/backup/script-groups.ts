import type { ScriptGroup } from '../../../shared/backup';

interface ScriptGroupStyle {
  readonly group: ScriptGroup;
  readonly label: string;
  readonly icon: string;
  readonly textColor: string;
  /** Background and border of a control that has the group switched on. */
  readonly activeBox: string;
}

/** The kinds of script a server has, in the order every list shows them. */
export const SCRIPT_GROUPS: readonly ScriptGroupStyle[] = [
  {
    group: 'weapons',
    label: 'Weapons',
    icon: 'shield',
    textColor: 'text-teal-500',
    activeBox: 'bg-teal-50 dark:bg-teal-900/20 border-teal-300 dark:border-teal-700',
  },
  {
    group: 'classes',
    label: 'Classes',
    icon: 'data_object',
    textColor: 'text-info',
    activeBox: 'bg-info/10 border-info/40',
  },
  {
    group: 'npcs',
    label: 'NPCs',
    icon: 'smart_toy',
    textColor: 'text-warning',
    activeBox: 'bg-warning/10 border-warning/40',
  },
];
