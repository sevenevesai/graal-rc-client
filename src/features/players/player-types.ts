import type { PlayerSummary } from '../../../shared/server';
import type { IpcResult } from '../../lib/ipc';

export type Player = PlayerSummary;

export type DetailTab = 'overview' | 'attributes' | 'rights' | 'comments';
export type AttributeSubTab = 'details' | 'flags' | 'weapons';
export type RightsSubTab = 'permissions' | 'folders';

/** Where to land in a player's details. */
export interface PlayerOpenOptions {
  tab?: DetailTab;
  attributeSubTab?: AttributeSubTab;
  rightsSubTab?: RightsSubTab;
  focus?: 'pm' | 'warp';
}

export type PlayerProps = Extract<IpcResult<'get-player-props'>, { success: true }>['props'];
export type PlayerRights = Extract<IpcResult<'get-player-rights'>, { success: true }>['rights'];
