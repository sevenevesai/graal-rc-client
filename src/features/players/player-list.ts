import type { Player } from './player-types';

/** The user's own RC session, which the server does not report back to it. */
const SELF_ID = -1;
/** Offline players have no id; theirs count down from here so that they stay unique. */
const FIRST_OFFLINE_ID = -100;

export type PlayerRole = 'self' | 'npc-server' | 'rc' | 'player';
export type SortColumn = 'name' | 'account' | 'location';

export interface PlayerSort {
  column: SortColumn;
  isDescending: boolean;
}

export interface PlayerSections {
  npcServers: Player[];
  /** Other RC clients, with the user's own session first. */
  staff: Player[];
  players: Player[];
  /** Senders of unread messages who have left the server. */
  offline: Player[];
  /** How many of the players the server reported match the search. */
  matchCount: number;
}

interface PlayerListInput {
  players: readonly Player[];
  searchTerm: string;
  sort: PlayerSort;
  self: { account: string; nickname: string } | null;
  /** Unread message count by account. */
  unreadPMs: Readonly<Record<string, number>>;
  /** Last known nickname by account. */
  pmNicknames: Readonly<Record<string, string>>;
}

/**
 * RC clients report a single space as their level. An empty, `Unknown` or `Offline` level only
 * means that the level is not known, so it does not make a player staff.
 */
export function isRcConnection(level: string): boolean {
  return level !== '' && level.trim() === '';
}

export function isNpcServer({ account, nickname }: Player): boolean {
  return [account, nickname].some((name) => /^(\(npcserver\)|npcserver)$/i.test(name));
}

export function playerRole(player: Player): PlayerRole {
  if (player.id === SELF_ID) return 'self';
  if (isNpcServer(player)) return 'npc-server';
  return isRcConnection(player.level) ? 'rc' : 'player';
}

function sortKey(player: Player, column: SortColumn): string {
  switch (column) {
    case 'name':
      return player.nickname || player.account;
    case 'account':
      return player.account;
    case 'location':
      return player.level;
  }
}

function sortPlayers(players: readonly Player[], { column, isDescending }: PlayerSort): Player[] {
  const direction = isDescending ? -1 : 1;
  return [...players].sort(
    (a, b) =>
      direction * sortKey(a, column).toLowerCase().localeCompare(sortKey(b, column).toLowerCase()),
  );
}

export function groupPlayers(input: PlayerListInput): PlayerSections {
  const { players, self, unreadPMs, pmNicknames } = input;
  const term = input.searchTerm.toLowerCase();
  const matches = (...texts: string[]) => texts.some((text) => text.toLowerCase().includes(term));

  const found = sortPlayers(
    players.filter((p) => matches(p.account, p.nickname, p.level, String(p.id))),
    input.sort,
  );
  const withRole = (role: PlayerRole) => found.filter((player) => playerRole(player) === role);

  const ownSession: Player[] =
    self && matches(self.account, self.nickname) ? [{ ...self, id: SELF_ID, level: '' }] : [];

  const online = new Set(players.map((player) => player.account));
  const offline = Object.keys(unreadPMs)
    .filter((account) => !online.has(account) && matches(account, pmNicknames[account] ?? ''))
    .map((account, index) => ({
      id: FIRST_OFFLINE_ID - index,
      account,
      nickname: pmNicknames[account] || account,
      level: 'Offline',
    }));

  return {
    npcServers: withRole('npc-server'),
    staff: [...ownSession, ...withRole('rc')],
    players: withRole('player'),
    offline,
    matchCount: found.length,
  };
}
