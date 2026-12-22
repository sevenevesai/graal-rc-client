import { describe, expect, it } from 'vitest';
import { groupPlayers, isRcConnection, playerRole } from '../../src/features/players/player-list';
import type { Player } from '../../src/features/players/player-types';

const player = (id: number, account: string, nickname = account, level = 'town.nw'): Player => ({
  id,
  account,
  nickname,
  level,
});

const NPC_SERVER = player(1, '(npcserver)', 'NPC-Server', '');
const STAFF = player(2, 'staff1', 'Staff', ' ');
const ALICE = player(3, 'player1', 'alice', 'beach.nw');
const BOB = player(4, 'player2', 'Bob', 'arena.nw');

const base = {
  players: [BOB, STAFF, ALICE, NPC_SERVER],
  searchTerm: '',
  sort: { column: 'name', isDescending: false },
  self: null,
  unreadPMs: {},
  pmNicknames: {},
} as const;

const accountsOf = (players: Player[]) => players.map((p) => p.account);

describe('playerRole', () => {
  it('recognises RC clients by their single-space level only', () => {
    expect(isRcConnection(' ')).toBe(true);
    for (const level of ['', 'Unknown', 'Offline', 'town.nw']) {
      expect(isRcConnection(level)).toBe(false);
    }
  });

  it('recognises the NPC-Server by account or nickname', () => {
    expect(playerRole(NPC_SERVER)).toBe('npc-server');
    expect(playerRole(player(9, 'x', 'NPCSERVER', ' '))).toBe('npc-server');
    expect(playerRole(STAFF)).toBe('rc');
    expect(playerRole(ALICE)).toBe('player');
  });
});

describe('groupPlayers', () => {
  it('splits players into sections', () => {
    const sections = groupPlayers(base);
    expect(accountsOf(sections.npcServers)).toEqual(['(npcserver)']);
    expect(accountsOf(sections.staff)).toEqual(['staff1']);
    expect(accountsOf(sections.players)).toEqual(['player1', 'player2']);
    expect(sections.offline).toEqual([]);
    expect(sections.matchCount).toBe(4);
  });

  it('sorts by the chosen column and direction', () => {
    const byLocation = groupPlayers({ ...base, sort: { column: 'location', isDescending: false } });
    expect(accountsOf(byLocation.players)).toEqual(['player2', 'player1']);
    const reversed = groupPlayers({ ...base, sort: { column: 'name', isDescending: true } });
    expect(accountsOf(reversed.players)).toEqual(['player2', 'player1']);
  });

  it('searches account, nickname, level and id', () => {
    const find = (searchTerm: string) => accountsOf(groupPlayers({ ...base, searchTerm }).players);
    expect(find('PLAYER2')).toEqual(['player2']);
    expect(find('alice')).toEqual(['player1']);
    expect(find('arena')).toEqual(['player2']);
    expect(find('3')).toEqual(['player1']);
  });

  it('puts the own session first among staff, without counting it as a match', () => {
    const self = { account: 'zed', nickname: 'Zed' };
    const sections = groupPlayers({ ...base, self });
    expect(accountsOf(sections.staff)).toEqual(['zed', 'staff1']);
    expect(playerRole(sections.staff[0])).toBe('self');
    expect(sections.matchCount).toBe(4);
    expect(groupPlayers({ ...base, self, searchTerm: 'alice' }).staff).toEqual([]);
  });

  it('lists senders of unread messages who are not online', () => {
    const { offline } = groupPlayers({
      ...base,
      unreadPMs: { player1: 1, player8: 2, player9: 1 },
      pmNicknames: { player9: 'Nina' },
    });
    expect(offline.map(({ account, nickname, level }) => [account, nickname, level])).toEqual([
      ['player8', 'player8', 'Offline'],
      ['player9', 'Nina', 'Offline'],
    ]);
    expect(new Set(offline.map((p) => p.id)).size).toBe(2);
  });
});
