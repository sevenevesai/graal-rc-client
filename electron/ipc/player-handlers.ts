import { snapshotPreWrite, snapshotRead } from '../backup/auto-snapshot';
import { openCaptureFolder } from '../diagnostics/player-props-capture';
import type { PlayerProps } from '../protocol/client/rc-client';
import { listPlayers } from '../session/players';
import { defineHandlers } from './define-handlers';
import { withConnection } from './results';

export const playerHandlers = defineHandlers({
  'get-players': () => withConnection(({ rc }) => ({ players: listPlayers(rc) })),

  'kick-player': ({ playerId }: { playerId: number }) =>
    withConnection(({ rc }) => rc.kickPlayer(playerId)),

  'warp-player': (target: { playerId: number; level: string; x: number; y: number }) =>
    withConnection(({ rc }) => rc.warpPlayer(target.playerId, target.level, target.x, target.y)),

  /** Goes to everyone when no player is given. */
  'admin-message': ({ message, playerId }: { message: string; playerId?: number }) =>
    withConnection(({ rc }) =>
      playerId === undefined ? rc.adminMessage(message) : rc.privateAdminMessage(playerId, message),
    ),

  'send-pm': ({ playerId, message }: { playerId: number; message: string }) =>
    withConnection(({ rc }) => rc.sendPrivateMessage(playerId, message)),

  'get-player-props': (request: {
    account: string;
    skipBackup?: boolean;
    capturePackets?: boolean;
  }) =>
    withConnection(async ({ rc, server }) => {
      rc.setPlayerPropsCapture(request.capturePackets ?? false);
      try {
        const props = await rc.getPlayerProps(request.account);
        if (!request.skipBackup) {
          void snapshotRead(server.name, 'player-props', request.account, null, props);
        }
        return { props };
      } finally {
        rc.setPlayerPropsCapture(false);
      }
    }),

  'set-player-props': (request: {
    account: string;
    props: Partial<PlayerProps>;
    skipBackup?: boolean;
  }) =>
    withConnection(async ({ rc, server }) => {
      if (!request.skipBackup) await snapshotPreWrite(server.name, 'player-props', request.account);
      await rc.setPlayerProps(request.account, request.props);
    }),

  'debug-open-player-props-capture-folder': () => openCaptureFolder(),

  'get-player-rights': ({ account }: { account: string }) =>
    withConnection(async ({ rc }) => ({ rights: await rc.getPlayerRights(account) })),

  'set-player-rights': (request: {
    account: string;
    rights: number;
    ipRange: string;
    folderAccess?: string;
  }) =>
    withConnection(({ rc }) =>
      rc.setPlayerRights(
        request.account,
        request.rights,
        request.ipRange,
        request.folderAccess ?? '',
      ),
    ),

  /** Comments are keyed by account name or by any custom name staff made up. */
  'get-comments': ({ name }: { name: string }) =>
    withConnection(async ({ rc }) => ({ comments: await rc.getComments(name) })),

  'set-comments': ({ name, comments }: { name: string; comments: string }) =>
    withConnection(({ rc }) => rc.setComments(name, comments)),
});
