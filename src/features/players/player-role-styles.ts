import type { PlayerRole } from './player-list';

interface RoleStyle {
  row: string;
  dot: string;
  name: string;
  account: string;
  location: string;
  avatar: string;
  /** Absent for players, whose avatar shows their initial. */
  avatarIcon?: string;
  badge?: { text: string; className: string };
}

export const ROLE_STYLES: Readonly<Record<PlayerRole, RoleStyle>> = {
  self: {
    row: 'bg-primary/5 dark:bg-primary/10',
    dot: 'bg-primary animate-pulse',
    name: 'text-primary',
    account: 'text-theme-muted',
    location: 'text-primary italic',
    avatar: 'bg-gradient-to-br from-primary to-primary-dark ring-2 ring-primary/30',
    avatarIcon: 'person',
    badge: { text: 'You', className: 'bg-primary/20 text-primary' },
  },
  'npc-server': {
    row: 'bg-purple-50/50 dark:bg-purple-900/10',
    dot: 'bg-purple-500',
    name: 'text-purple-600 dark:text-purple-400',
    account: 'text-purple-500 dark:text-purple-400',
    location: 'text-theme-text',
    avatar: 'bg-gradient-to-br from-purple-500 to-purple-700',
    avatarIcon: 'smart_toy',
    badge: {
      text: 'System',
      className: 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400',
    },
  },
  rc: {
    row: 'bg-warning/5 hover:bg-warning/10',
    dot: 'bg-warning',
    name: 'text-warning',
    account: 'text-theme-muted',
    location: 'text-warning italic',
    avatar: 'bg-gradient-to-br from-amber-500 to-amber-700',
    avatarIcon: 'shield',
    badge: { text: 'RC', className: 'bg-warning/15 text-warning' },
  },
  player: {
    row: 'hover:bg-gray-50 dark:hover:bg-slate-800/50',
    dot: 'bg-emerald-500',
    name: 'text-theme-text',
    account: 'text-theme-muted',
    location: 'text-theme-text',
    avatar: 'bg-gradient-to-br from-slate-600 to-slate-800',
  },
};
