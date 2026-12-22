import type { PlayerSummary } from '../../shared/server';
import type { RCClient } from '../protocol/client/rc-client';

export function listPlayers(rc: RCClient): PlayerSummary[] {
  return rc.getPlayers().map((player) => ({
    id: player.getId(),
    account: player.getAccount(),
    nickname: player.getNickname(),
    level: player.getLevel(),
  }));
}
