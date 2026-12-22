import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { SmartContextMenu } from '../../components/SmartContextMenu';
import { invoke } from '../../lib/ipc';
import { AdminNoticeDialog } from './AdminNoticeDialog';
import { groupPlayers, playerRole, type PlayerSort } from './player-list';
import { playerMenuItems } from './player-menu';
import type { Player, PlayerOpenOptions } from './player-types';
import { PlayerListHeader } from './PlayerListHeader';
import { PlayerRow, type PlayerListDensity } from './PlayerRow';
import { PlayersToolbar } from './PlayersToolbar';
import { UnreadBadge } from './UnreadBadge';
import { usePlayers } from './use-players';

export type { Player, PlayerOpenOptions };

interface PlayersPanelProps {
  onOpenPlayer?: (player: Player, options?: PlayerOpenOptions) => void;
  onSendChat?: (message: string) => void;
  serverName?: string;
  /** Unread message count by account. */
  unreadPMs?: Record<string, number>;
  /** Last known nickname by account, for senders who have left. */
  pmNicknames?: Record<string, string>;
  currentAccount?: string;
  currentNickname?: string;
  onPlayerCountChange?: (count: number) => void;
}

const DENSITY_KEY = 'players-list-size';
const NONE = {};

function loadDensity(): PlayerListDensity {
  return localStorage.getItem(DENSITY_KEY) === 'compact' ? 'compact' : 'comfy';
}

export function PlayersPanel({
  onOpenPlayer,
  onSendChat,
  serverName,
  unreadPMs = NONE,
  pmNicknames = NONE,
  currentAccount,
  currentNickname,
  onPlayerCountChange,
}: PlayersPanelProps) {
  const { players, isLoading, error, refresh } = usePlayers({
    serverName,
    onCountChange: onPlayerCountChange,
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [sort, setSort] = useState<PlayerSort>({ column: 'name', isDescending: false });
  const [density, setDensity] = useState(loadDensity);
  const [menu, setMenu] = useState<{ x: number; y: number; player: Player } | null>(null);
  const [noticeTarget, setNoticeTarget] = useState<Player | null>(null);
  const [kickTarget, setKickTarget] = useState<Player | null>(null);

  useEffect(() => localStorage.setItem(DENSITY_KEY, density), [density]);

  const sections = useMemo(
    () =>
      groupPlayers({
        players,
        searchTerm,
        sort,
        self: currentAccount
          ? { account: currentAccount, nickname: currentNickname || currentAccount }
          : null,
        unreadPMs,
        pmNicknames,
      }),
    [players, searchTerm, sort, currentAccount, currentNickname, unreadPMs, pmNicknames],
  );

  const openMessages = (player: Player) => onOpenPlayer?.(player, { tab: 'overview', focus: 'pm' });

  const kick = async (player: Player) => {
    setKickTarget(null);
    const result = await invoke('kick-player', { playerId: player.id });
    if (!result.success) console.error('Failed to disconnect the player:', result.error);
    void refresh();
  };

  const renderRow = (player: Player) => (
    <PlayerRow
      key={player.id}
      player={player}
      density={density}
      unreadCount={unreadPMs[player.account] ?? 0}
      onOpen={() =>
        playerRole(player) === 'npc-server' ? openMessages(player) : onOpenPlayer?.(player)
      }
      onMessage={() => openMessages(player)}
      onDisconnect={() => setKickTarget(player)}
      onContextMenu={(e: MouseEvent) => {
        e.preventDefault();
        setMenu({ x: e.clientX, y: e.clientY, player });
      }}
    />
  );

  return (
    <div
      data-panel="players"
      className="flex-1 flex flex-col overflow-hidden bg-background-light dark:bg-background-dark"
    >
      <PlayersToolbar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onlineCount={players.length}
        density={density}
        onDensityChange={setDensity}
        isLoading={isLoading}
        onRefresh={() => void refresh()}
      />
      <PlayerListHeader density={density} sort={sort} onSortChange={setSort} />

      <div className="flex-1 overflow-y-auto">
        {sections.matchCount === 0 && sections.offline.length === 0 ? (
          <div className="p-8 text-center text-gray-400 dark:text-slate-500">
            {isLoading
              ? 'Loading...'
              : (error ?? (searchTerm ? 'No matching players' : 'No players online'))}
          </div>
        ) : (
          <>
            <Section
              title="System"
              count={sections.npcServers.length}
              className="bg-purple-50 dark:bg-slate-800 border-purple-100 dark:border-purple-900/50 text-purple-600 dark:text-purple-400"
            >
              {sections.npcServers.map(renderRow)}
            </Section>
            <Section
              title="Admins / RC"
              count={sections.staff.length}
              className="bg-warning/10 dark:bg-surface-dark border-warning/20 text-warning"
            >
              {sections.staff.map(renderRow)}
            </Section>
            <Section
              title="Players"
              count={sections.players.length}
              className="bg-emerald-50 dark:bg-slate-800 border-emerald-100 dark:border-emerald-900/50 text-emerald-600 dark:text-emerald-400"
            >
              {sections.players.map(renderRow)}
            </Section>
            <Section
              title="Offline"
              count={sections.offline.length}
              className="bg-surface-light dark:bg-surface-dark border-theme-border/50 text-gray-400 dark:text-slate-500"
            >
              {sections.offline.map((player) => (
                <OfflineRow
                  key={player.account}
                  player={player}
                  unreadCount={unreadPMs[player.account] ?? 0}
                  onOpen={() => openMessages(player)}
                />
              ))}
            </Section>
          </>
        )}
      </div>

      <div className="px-4 py-2 border-t border-theme-border flex items-center text-xs text-gray-400 dark:text-slate-500 bg-surface-light dark:bg-surface-dark/50">
        Showing {sections.matchCount} of {players.length} players
        <span className="mx-2">•</span>
        <span className="text-theme-muted">Double-click to view details</span>
      </div>

      {menu && (
        <SmartContextMenu
          x={menu.x}
          y={menu.y}
          items={playerMenuItems(menu.player, {
            open: (options) => onOpenPlayer?.(menu.player, options),
            sendNotice: () => setNoticeTarget(menu.player),
            disconnect: () => setKickTarget(menu.player),
            updateLevel: () => onSendChat?.(`/updatelevel ${menu.player.level}`),
          })}
          onClose={() => setMenu(null)}
        />
      )}
      {noticeTarget && (
        <AdminNoticeDialog player={noticeTarget} onClose={() => setNoticeTarget(null)} />
      )}
      <ConfirmDialog
        isOpen={kickTarget !== null}
        title="Disconnect Player"
        message={`Disconnect ${kickTarget?.nickname || kickTarget?.account}?`}
        confirmText="Disconnect"
        danger
        onConfirm={() => {
          if (kickTarget) void kick(kickTarget);
        }}
        onCancel={() => setKickTarget(null)}
      />
    </div>
  );
}

interface SectionProps {
  title: string;
  count: number;
  className: string;
  children: ReactNode;
}

function Section({ title, count, className, children }: SectionProps) {
  if (count === 0) return null;
  return (
    <>
      <div
        className={`px-4 py-1.5 border-y sticky top-0 z-10 text-xs font-semibold uppercase tracking-wider ${className}`}
      >
        {title} ({count})
      </div>
      {children}
    </>
  );
}

interface OfflineRowProps {
  player: Player;
  unreadCount: number;
  onOpen: () => void;
}

function OfflineRow({ player, unreadCount, onOpen }: OfflineRowProps) {
  return (
    <div
      className="px-3 py-1.5 flex items-center gap-2 transition-colors select-none border-b border-gray-100/50 dark:border-slate-800/50 hover:bg-gray-50 dark:hover:bg-slate-800/50 cursor-pointer"
      onClick={onOpen}
      title="Click to view message"
    >
      <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-gray-400 dark:bg-slate-600" />
      <span className="text-xs text-theme-muted truncate">{player.nickname}</span>
      <span className="text-[10px] text-gray-400 dark:text-slate-600 truncate">
        {player.account}
      </span>
      <span className="text-[10px] text-gray-400 dark:text-slate-600 italic ml-auto shrink-0">
        Offline
      </span>
      <UnreadBadge count={unreadCount} />
    </div>
  );
}
