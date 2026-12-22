import type { ContextMenuItem } from '../../components/SmartContextMenu';
import { isNpcServer } from './player-list';
import type { Player, PlayerOpenOptions } from './player-types';

interface PlayerMenuActions {
  open: (options: PlayerOpenOptions) => void;
  sendNotice: () => void;
  disconnect: () => void;
  updateLevel: () => void;
}

export function playerMenuItems(player: Player, actions: PlayerMenuActions): ContextMenuItem[] {
  const { open, sendNotice, disconnect, updateLevel } = actions;
  const message: ContextMenuItem = {
    id: 'pm',
    label: 'Private Message',
    icon: 'chat',
    onClick: () => open({ tab: 'overview', focus: 'pm' }),
  };
  if (isNpcServer(player)) return [message];

  return [
    message,
    { id: 'notice', label: 'Admin Notice', icon: 'notifications_active', onClick: sendNotice },
    { id: 'profile', label: 'Profile', icon: 'person', onClick: () => open({ tab: 'overview' }) },
    { id: 'divider-edit', divider: true },
    {
      id: 'attributes',
      label: 'Edit Attributes',
      icon: 'tune',
      onClick: () => open({ tab: 'attributes', attributeSubTab: 'flags' }),
    },
    {
      id: 'rights',
      label: 'Edit Rights',
      icon: 'admin_panel_settings',
      onClick: () => open({ tab: 'rights' }),
    },
    { id: 'divider-disconnect', divider: true },
    { id: 'disconnect', label: 'Disconnect', icon: 'logout', danger: true, onClick: disconnect },
    { id: 'divider-level', divider: true },
    {
      id: 'warp',
      label: 'Warp',
      icon: 'my_location',
      onClick: () => open({ tab: 'overview', focus: 'warp' }),
    },
    {
      id: 'update-level',
      label: 'Update Level',
      icon: 'refresh',
      disabled: player.level.trim() === '' || player.level === 'Unknown',
      onClick: updateLevel,
    },
  ];
}
