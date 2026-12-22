import type { MouseEvent, ReactNode } from 'react';
import { CopyableText } from './CopyableText';
import { playerRole, type PlayerRole } from './player-list';
import { ROLE_STYLES } from './player-role-styles';
import type { Player } from './player-types';
import { UnreadBadge } from './UnreadBadge';

export type PlayerListDensity = 'compact' | 'comfy';

interface PlayerRowProps {
  player: Player;
  density: PlayerListDensity;
  unreadCount: number;
  onOpen: () => void;
  onMessage: () => void;
  onDisconnect: () => void;
  onContextMenu: (e: MouseEvent) => void;
}

const ROW_LAYOUT: Readonly<Record<PlayerListDensity, string>> = {
  compact: 'px-3 py-1 gap-2 border-gray-100/50 dark:border-slate-800/50',
  comfy: 'px-4 py-3 gap-4 border-gray-100 dark:border-slate-800',
};

/** The level, or what a client without one is doing instead. */
function locationText(player: Player, role: PlayerRole): string {
  if (role === 'self' || role === 'rc') return 'RC Client';
  return player.level || (role === 'npc-server' ? 'Server Process' : 'Unknown');
}

export function PlayerRow({
  player,
  density,
  unreadCount,
  onOpen,
  onMessage,
  onDisconnect,
  onContextMenu,
}: PlayerRowProps) {
  const role = playerRole(player);
  const styles = ROLE_STYLES[role];
  const isSelf = role === 'self';
  const isCompact = density === 'compact';
  const textSize = isCompact ? 'text-xs' : 'text-sm';

  return (
    <div
      className={`grid grid-cols-[2fr_1.5fr_2fr_auto] items-center transition-colors select-none border-b ${ROW_LAYOUT[density]} ${styles.row}`}
      onDoubleClick={isSelf ? undefined : onOpen}
      onContextMenu={isSelf ? undefined : onContextMenu}
    >
      {isCompact ? (
        <CompactName player={player} role={role} unreadCount={unreadCount} />
      ) : (
        <ComfyName player={player} role={role} unreadCount={unreadCount} />
      )}

      <div className="min-w-0">
        <CopyableText
          text={player.account}
          isDisabled={role === 'npc-server'}
          className={`${textSize} ${styles.account}`}
        />
      </div>

      <div className="flex items-center gap-2 min-w-0">
        {!isCompact && <span className={`w-2 h-2 rounded-full shrink-0 ${styles.dot}`} />}
        <div className="min-w-0 flex-1">
          <CopyableText
            text={locationText(player, role)}
            isDisabled={role !== 'player' || !player.level}
            className={`${textSize} ${styles.location}`}
          />
        </div>
      </div>

      <div className="w-20 flex items-center justify-center gap-1">
        {isSelf ? (
          !isCompact && <span className="text-xs text-primary italic">Connected</span>
        ) : (
          <>
            <ActionButton
              title="Private Message"
              icon="chat"
              hoverColor="hover:text-primary"
              isCompact={isCompact}
              onClick={onMessage}
            />
            {role !== 'npc-server' && (
              <ActionButton
                title="Disconnect"
                icon="logout"
                hoverColor="hover:text-danger"
                isCompact={isCompact}
                onClick={onDisconnect}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

interface NameProps {
  player: Player;
  role: PlayerRole;
  unreadCount: number;
}

function CompactName({ player, role, unreadCount }: NameProps) {
  const styles = ROLE_STYLES[role];
  return (
    <div className="flex items-center gap-1 min-w-0">
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} />
      <span className={`text-xs truncate ${styles.name}`}>{player.nickname || player.account}</span>
      {role === 'self' && <span className="text-[10px] text-primary font-medium">(You)</span>}
      <UnreadBadge count={unreadCount} />
    </div>
  );
}

function ComfyName({ player, role, unreadCount }: NameProps) {
  const { avatar, avatarIcon, name, badge } = ROLE_STYLES[role];
  const displayName = player.nickname || player.account;
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0 ${avatar}`}
      >
        {avatarIcon ? (
          <span className="material-icons-round text-lg">{avatarIcon}</span>
        ) : (
          displayName.charAt(0).toUpperCase()
        )}
      </div>
      <div className="min-w-0">
        <div className={`flex items-center gap-2 font-medium ${name}`}>
          <span className="truncate">{displayName}</span>
          {badge && <RoleBadge className={badge.className}>{badge.text}</RoleBadge>}
          <UnreadBadge count={unreadCount} />
        </div>
        <div className="text-xs text-gray-400 dark:text-slate-500">
          {role === 'self' ? 'RC Client' : `ID: ${player.id}`}
        </div>
      </div>
    </div>
  );
}

function RoleBadge({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded uppercase shrink-0 ${className}`}>
      {children}
    </span>
  );
}

interface ActionButtonProps {
  title: string;
  icon: string;
  hoverColor: string;
  isCompact: boolean;
  onClick: () => void;
}

function ActionButton({ title, icon, hoverColor, isCompact, onClick }: ActionButtonProps) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`${isCompact ? 'w-5 h-5' : 'w-8 h-8'} flex items-center justify-center rounded hover:bg-hover-light dark:hover:bg-hover-dark text-gray-400 ${hoverColor} transition-colors`}
      title={title}
    >
      <span className={`material-icons-round leading-none ${isCompact ? 'text-sm' : 'text-lg'}`}>
        {icon}
      </span>
    </button>
  );
}
