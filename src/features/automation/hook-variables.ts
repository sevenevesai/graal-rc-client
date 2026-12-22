import type { HookEventName } from '../../../shared/automation';

export interface HookVariable {
  readonly name: string;
  readonly description: string;
}

/** Hooks run in cmd.exe on Windows and in sh elsewhere. */
export const IS_WINDOWS = navigator.platform.startsWith('Win');

/** How a command refers to a variable in the shell of this computer. */
export function variableReference(name: string): string {
  return IS_WINDOWS ? `%${name}%` : `$${name}`;
}

/** Set for every hook. */
export const BASE_VARIABLES: readonly HookVariable[] = [
  { name: 'GRAAL_SERVER', description: 'Connected server name' },
  { name: 'GRAAL_WORKSPACE', description: 'Sync workspace path' },
  { name: 'GRAAL_ACCOUNT', description: 'Logged-in RC account' },
];

/** Set in addition for single events. */
export const EVENT_VARIABLES: Partial<Record<HookEventName, readonly HookVariable[]>> = {
  onSyncPullComplete: [
    { name: 'GRAAL_SYNC_TYPE', description: 'scripts or files' },
    { name: 'GRAAL_SYNC_COUNT', description: 'Number of items downloaded' },
  ],
  onSyncPushComplete: [
    { name: 'GRAAL_SYNC_TYPE', description: 'script or file' },
    { name: 'GRAAL_SYNC_PATH', description: 'Relative path (e.g. weapons/MyWeapon)' },
    { name: 'GRAAL_SCRIPT_NAME', description: 'Script name (script uploads only)' },
    { name: 'GRAAL_SCRIPT_TYPE', description: 'weapon, class, or npc (script uploads only)' },
  ],
  onScriptSaved: [
    { name: 'GRAAL_SCRIPT_TYPE', description: 'weapon, class, or npc' },
    { name: 'GRAAL_SCRIPT_NAME', description: 'Script name' },
  ],
  onBackupComplete: [
    { name: 'GRAAL_BACKUP_PATH', description: 'Output file/folder path' },
    { name: 'GRAAL_BACKUP_FILES', description: 'Total file count' },
    { name: 'GRAAL_BACKUP_SIZE', description: 'Total bytes' },
  ],
  onPlayerJoined: [
    { name: 'GRAAL_PLAYER_ACCOUNT', description: 'Player account name' },
    { name: 'GRAAL_PLAYER_NICKNAME', description: 'Player display name' },
    { name: 'GRAAL_PLAYER_LEVEL', description: 'Level name' },
  ],
  onPlayerLeft: [
    { name: 'GRAAL_PLAYER_ACCOUNT', description: 'Player account name' },
    { name: 'GRAAL_PLAYER_NICKNAME', description: 'Player display name' },
    { name: 'GRAAL_PLAYER_LEVEL', description: 'Last known level' },
  ],
  onChatReceived: [
    { name: 'GRAAL_CHAT_MESSAGE', description: 'Chat message text' },
    { name: 'GRAAL_CHAT_CHANNEL', description: 'Channel name' },
  ],
  onPrivateMessage: [
    { name: 'GRAAL_PM_FROM', description: 'Sender account' },
    { name: 'GRAAL_PM_NICKNAME', description: 'Sender display name' },
    { name: 'GRAAL_PM_MESSAGE', description: 'Message text' },
  ],
};
