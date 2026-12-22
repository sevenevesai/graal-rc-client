import type { ScriptKind } from '../../shared/scripts';

interface ToolInfo {
  readonly title: string;
  readonly icon: string;
  readonly color: string;
}

export const TOOLS = {
  chat: { title: 'RC Chat', icon: 'chat', color: 'text-emerald-500 dark:text-emerald-400' },
  players: { title: 'Players', icon: 'group', color: 'text-danger' },
  'server-options': { title: 'Server Options', icon: 'tune', color: 'text-info' },
  'server-flags': {
    title: 'Server Flags',
    icon: 'flag',
    color: 'text-orange-500 dark:text-orange-400',
  },
  'folder-config': { title: 'Folder Config', icon: 'folder', color: 'text-warning' },
  'file-browser': {
    title: 'File Browser',
    icon: 'inventory_2',
    color: 'text-purple-500 dark:text-purple-400',
  },
  'level-editor': {
    title: 'Level Editor',
    icon: 'map',
    color: 'text-teal-500 dark:text-teal-400',
  },
  npcs: { title: 'NPCs', icon: 'smart_toy', color: 'text-warning' },
  classes: { title: 'Classes', icon: 'data_object', color: 'text-info' },
  weapons: { title: 'Weapons', icon: 'shield', color: 'text-teal-500 dark:text-teal-400' },
  sync: { title: 'Server Sync', icon: 'sync', color: 'text-info' },
  automation: { title: 'Automation', icon: 'terminal', color: 'text-info' },
  backup: { title: 'Backup', icon: 'backup', color: 'text-orange-500 dark:text-orange-400' },
} as const satisfies Record<string, ToolInfo>;

export type ToolId = keyof typeof TOOLS;
export type ScriptToolId = Extract<ToolId, 'npcs' | 'classes' | 'weapons'>;

/** Sidebar order, with a divider between groups. */
export const TOOL_GROUPS: readonly (readonly ToolId[])[] = [
  ['chat', 'players'],
  ['server-options', 'server-flags', 'folder-config', 'file-browser', 'level-editor'],
  ['npcs', 'classes', 'weapons'],
  ['sync', 'automation', 'backup'],
];

/** These talk to the NPC-Server and are unavailable without it. */
export const SCRIPT_TOOLS: Readonly<
  Record<ScriptToolId, { readonly kind: ScriptKind; readonly listTitle: string }>
> = {
  weapons: { kind: 'weapon', listTitle: 'Weapons List' },
  classes: { kind: 'class', listTitle: 'Classes List' },
  npcs: { kind: 'npc', listTitle: 'NPCs List' },
};

export const TOOL_OF_SCRIPT: Readonly<Record<ScriptKind, ScriptToolId>> = {
  weapon: 'weapons',
  class: 'classes',
  npc: 'npcs',
};

export function isScriptTool(tool: ToolId): tool is ScriptToolId {
  return tool in SCRIPT_TOOLS;
}
