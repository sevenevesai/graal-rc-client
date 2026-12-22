import type { HookEventName } from '../../../shared/automation';

export interface HookEventInfo {
  readonly label: string;
  readonly description: string;
  readonly icon: string;
  readonly badgeClass: string;
  readonly group: string;
}

const PURPLE = 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400';
const ORANGE = 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400';

export const HOOK_EVENT_INFO: Record<HookEventName, HookEventInfo> = {
  onConnected: {
    label: 'Connected',
    description: 'RC login success',
    icon: 'login',
    badgeClass: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400',
    group: 'Connection',
  },
  onNCConnected: {
    label: 'NC Connected',
    description: 'NPC-Server login',
    icon: 'dns',
    badgeClass: 'bg-info/15 text-info',
    group: 'Connection',
  },
  onDisconnected: {
    label: 'Disconnected',
    description: 'RC disconnect',
    icon: 'logout',
    badgeClass: 'bg-danger/15 text-danger',
    group: 'Connection',
  },
  onSyncPullComplete: {
    label: 'Sync Pull',
    description: 'Sync downloaded scripts/files from server',
    icon: 'cloud_download',
    badgeClass: PURPLE,
    group: 'Sync',
  },
  onSyncPushComplete: {
    label: 'Sync Push',
    description: 'Sync uploaded changed file/script to server',
    icon: 'cloud_upload',
    badgeClass: PURPLE,
    group: 'Sync',
  },
  onScriptSaved: {
    label: 'Script Saved',
    description: 'Weapon/class/NPC script saved via editor',
    icon: 'save',
    badgeClass: 'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-400',
    group: 'Scripts',
  },
  onBackupComplete: {
    label: 'Backup Done',
    description: 'Full backup finished',
    icon: 'inventory_2',
    badgeClass: 'bg-warning/15 text-warning',
    group: 'Backup',
  },
  onPlayerJoined: {
    label: 'Player Joined',
    description: 'Player connected to server',
    icon: 'person_add',
    badgeClass: 'bg-teal-100 dark:bg-teal-900/30 text-teal-700 dark:text-teal-400',
    group: 'Players',
  },
  onPlayerLeft: {
    label: 'Player Left',
    description: 'Player disconnected from server',
    icon: 'person_remove',
    badgeClass: 'bg-inset-light dark:bg-inset-dark/30 text-theme-muted',
    group: 'Players',
  },
  onChatReceived: {
    label: 'Chat Received',
    description: 'RC chat message received',
    icon: 'chat',
    badgeClass: 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400',
    group: 'Chat',
  },
  onPrivateMessage: {
    label: 'PM Received',
    description: 'Private message received from player',
    icon: 'mail',
    badgeClass: 'bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400',
    group: 'Chat',
  },
  onServerOptionsChanged: {
    label: 'Options Saved',
    description: 'You saved server options',
    icon: 'tune',
    badgeClass: ORANGE,
    group: 'Server',
  },
  onFolderConfigChanged: {
    label: 'Folders Saved',
    description: 'You saved folder config',
    icon: 'folder_special',
    badgeClass: ORANGE,
    group: 'Server',
  },
  onServerFlagsChanged: {
    label: 'Flags Saved',
    description: 'You saved server flags',
    icon: 'flag',
    badgeClass: ORANGE,
    group: 'Server',
  },
};
