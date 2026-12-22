import { PlayerDetailPanel } from '../features/players/PlayerDetailPanel';
import { PlayersPanel } from '../features/players/PlayersPanel';
import { invoke } from '../lib/ipc';
import type { AppState } from './use-app-state';

interface PlayersViewProps {
  readonly app: AppState;
  readonly serverName: string;
}

/** The players tool: the active tab's profile, or the list of everyone online. */
export function PlayersView({ app, serverName }: PlayersViewProps) {
  const { connection, messages, players, settings } = app;
  const { account: ownAccount } = app.login.fields;
  const { selected } = players;

  if (!selected) {
    return (
      <PlayersPanel
        onOpenPlayer={app.openPlayer}
        onSendChat={(message) => void invoke('send-chat', { message })}
        serverName={serverName}
        unreadPMs={messages.unread}
        pmNicknames={messages.nicknames}
        currentAccount={ownAccount}
        currentNickname={settings.nickname || undefined}
        onPlayerCountChange={connection.setPlayerCount}
      />
    );
  }

  const { account } = selected;
  return (
    <PlayerDetailPanel
      key={account}
      player={selected}
      onClose={() => players.close(account)}
      cachedData={players.cache[account]}
      tabState={players.viewStates[account]}
      initialOptions={players.openOptions}
      onOptionsConsumed={players.consumeOpenOptions}
      onCacheUpdate={(data) => players.updateCache(account, data)}
      onTabStateChange={(state) => players.setViewState(account, state)}
      pmConversation={messages.conversations[account]}
      myNickname={settings.nickname || ownAccount || undefined}
      onSendPM={(message) => messages.send(selected, message)}
      onDeletePM={(index) => messages.deleteMessage(account, index)}
      onClearPMs={() => messages.clearConversation(account)}
    />
  );
}
