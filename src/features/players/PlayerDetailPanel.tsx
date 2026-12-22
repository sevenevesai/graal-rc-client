import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { invoke } from '../../lib/ipc';
import { useStableCallback } from '../../lib/use-stable-callback';
import { isNpcServer } from './player-list';
import type {
  AttributeSubTab,
  DetailTab,
  Player,
  PlayerOpenOptions,
  PlayerProps,
  PlayerRights,
  RightsSubTab,
} from './player-types';
import { PlayerAttributesTab } from './PlayerAttributesTab';
import { PlayerCommentsTab } from './PlayerCommentsTab';
import { PlayerHeader } from './PlayerHeader';
import { EMPTY_WARP_TARGET, PlayerLocationCard } from './PlayerLocationCard';
import { PlayerRightsTab } from './PlayerRightsTab';
import { PrivateMessages, type PMMessage } from './PrivateMessages';
import { useComments } from './use-comments';
import { usePlayerAttributes } from './use-player-attributes';
import { usePlayerRights } from './use-player-rights';

export type { PMMessage };

/** Open tabs of one player, kept by the owner while another player is shown. */
export interface PlayerTabState {
  activeTab: DetailTab;
  attributeSubTab: AttributeSubTab;
  rightsSubTab: RightsSubTab;
}

/** What was already fetched for one player, kept by the owner like `PlayerTabState`. */
export interface PlayerCachedData {
  props?: PlayerProps;
  rights?: PlayerRights;
  comments?: string;
}

/** The panel keeps edits in its own state, so render it with the account as `key`. */
interface PlayerDetailPanelProps {
  player: Player;
  onClose?: () => void;
  cachedData?: PlayerCachedData;
  tabState?: PlayerTabState;
  onCacheUpdate?: (data: Partial<PlayerCachedData>) => void;
  onTabStateChange?: (state: PlayerTabState) => void;
  /** Where to go next; `onOptionsConsumed` reports that it happened. */
  initialOptions?: PlayerOpenOptions | null;
  onOptionsConsumed?: () => void;
  pmConversation?: PMMessage[];
  onSendPM: (message: string) => Promise<void>;
  onDeletePM?: (index: number) => void;
  onClearPMs?: () => void;
  myNickname?: string;
}

const DEFAULT_TABS: PlayerTabState = {
  activeTab: 'overview',
  attributeSubTab: 'details',
  rightsSubTab: 'permissions',
};
const NO_MESSAGES: PMMessage[] = [];
/** Long enough for the tab that holds the field to render. */
const FOCUS_DELAY_MS = 100;

const PLAYER_TABS: readonly { id: DetailTab; label: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', icon: 'person' },
  { id: 'attributes', label: 'Attributes', icon: 'tune' },
  { id: 'rights', label: 'Rights', icon: 'admin_panel_settings' },
  { id: 'comments', label: 'Comments', icon: 'comment' },
];
/** The NPC-Server shows up as a player but has no account behind it. */
const NPC_SERVER_TABS: typeof PLAYER_TABS = [{ id: 'overview', label: 'Messages', icon: 'chat' }];

export function PlayerDetailPanel({
  player,
  onClose,
  cachedData,
  tabState,
  onCacheUpdate,
  onTabStateChange,
  initialOptions,
  onOptionsConsumed,
  pmConversation = NO_MESSAGES,
  onSendPM,
  onDeletePM,
  onClearPMs,
  myNickname = 'You',
}: PlayerDetailPanelProps) {
  const { account } = player;
  const isServer = isNpcServer(player);
  const displayName = player.nickname || account;

  const [tabs, setTabs] = useState(tabState ?? DEFAULT_TABS);
  const [pmDraft, setPmDraft] = useState('');
  const [warpTarget, setWarpTarget] = useState(EMPTY_WARP_TARGET);
  const [isKickConfirmOpen, setIsKickConfirmOpen] = useState(false);
  const pmInputRef = useRef<HTMLTextAreaElement>(null);
  const warpInputRef = useRef<HTMLInputElement>(null);

  // These live here rather than in their tabs so that unsaved edits survive switching tabs.
  const attributes = usePlayerAttributes(account, cachedData?.props, (props) =>
    onCacheUpdate?.({ props }),
  );
  const rights = usePlayerRights(account, cachedData?.rights, (loaded) =>
    onCacheUpdate?.({ rights: loaded }),
  );
  const comments = useComments(account, {
    initial: cachedData?.comments,
    onSynced: (loaded) => onCacheUpdate?.({ comments: loaded }),
  });

  const changeTabs = (change: Partial<PlayerTabState>) => {
    const next = { ...tabs, ...change };
    setTabs(next);
    onTabStateChange?.(next);
  };

  const applyOptions = useStableCallback((options: PlayerOpenOptions) => {
    changeTabs({
      activeTab: options.tab ?? tabs.activeTab,
      attributeSubTab: options.attributeSubTab ?? tabs.attributeSubTab,
      rightsSubTab: options.rightsSubTab ?? tabs.rightsSubTab,
    });
    if (options.focus) {
      const inputRef = options.focus === 'pm' ? pmInputRef : warpInputRef;
      setTimeout(() => inputRef.current?.focus(), FOCUS_DELAY_MS);
    }
    onOptionsConsumed?.();
  });
  useEffect(() => {
    if (initialOptions) applyOptions(initialOptions);
  }, [initialOptions, applyOptions]);

  const kick = async () => {
    setIsKickConfirmOpen(false);
    const result = await invoke('kick-player', { playerId: player.id });
    if (!result.success) console.error('Failed to disconnect the player:', result.error);
    onClose?.();
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-background-light dark:bg-background-dark">
      <PlayerHeader player={player} onDisconnect={() => setIsKickConfirmOpen(true)} />

      <div className="px-6 border-b border-theme-border bg-surface-light dark:bg-surface-dark/50 flex gap-1">
        {(isServer ? NPC_SERVER_TABS : PLAYER_TABS).map((tab) => (
          <button
            key={tab.id}
            onClick={() => changeTabs({ activeTab: tab.id })}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tabs.activeTab === tab.id
                ? 'border-primary text-primary bg-surface-light dark:bg-surface-dark'
                : 'border-transparent text-theme-muted hover:text-gray-700 dark:hover:text-slate-200'
            }`}
          >
            <span className="material-icons-round text-lg">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-hidden p-6 flex flex-col">
        {tabs.activeTab === 'overview' && (
          <div className="flex flex-col gap-6 flex-1 min-h-0 overflow-y-auto">
            {!isServer && (
              <PlayerLocationCard
                player={player}
                levelInputRef={warpInputRef}
                warpTarget={warpTarget}
                onWarpTargetChange={setWarpTarget}
              />
            )}
            <PrivateMessages
              messages={pmConversation}
              myName={myNickname}
              theirName={displayName}
              inputRef={pmInputRef}
              draft={pmDraft}
              onDraftChange={setPmDraft}
              onSend={onSendPM}
              onDelete={onDeletePM}
              onClear={onClearPMs}
            />
          </div>
        )}
        {tabs.activeTab === 'attributes' && (
          <PlayerAttributesTab
            account={account}
            attributes={attributes}
            subTab={tabs.attributeSubTab}
            onSubTabChange={(attributeSubTab) => changeTabs({ attributeSubTab })}
          />
        )}
        {tabs.activeTab === 'rights' && (
          <PlayerRightsTab
            rights={rights}
            subTab={tabs.rightsSubTab}
            onSubTabChange={(rightsSubTab) => changeTabs({ rightsSubTab })}
          />
        )}
        {tabs.activeTab === 'comments' && <PlayerCommentsTab comments={comments} />}
      </div>

      <ConfirmDialog
        isOpen={isKickConfirmOpen}
        title="Disconnect Player"
        message={`Disconnect ${displayName}?`}
        confirmText="Disconnect"
        danger
        onConfirm={() => void kick()}
        onCancel={() => setIsKickConfirmOpen(false)}
      />
    </div>
  );
}
