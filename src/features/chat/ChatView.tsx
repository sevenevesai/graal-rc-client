import { useRef, useState } from 'react';
import { invoke } from '../../lib/ipc';
import { RC_CHAT } from './channel-messages';
import { parseLocalCommand, type LocalCommand } from './chat-commands';
import { ChatInputBar, ReadOnlyBar } from './ChatInputBar';
import type { ChatLinkHandlers } from './ChatMessageRow';
import { ChatPanel } from './ChatPanel';
import {
  loadCustomCommands,
  loadFavorites,
  saveFavorites,
  type CustomCommand,
} from './command-storage';
import { CommandsDialog } from './CommandsDialog';
import { QuickCommandsBar } from './QuickCommandsBar';
import { loadReadOnlyChannels, saveReadOnlyChannels } from './read-only-channels';
import type { ChatChannels } from './use-chat-channels';
import type { ChatInputState } from './use-chat-input';

interface ChatViewProps extends ChatLinkHandlers {
  readonly serverName: string;
  readonly chat: ChatChannels;
  readonly input: ChatInputState;
  readonly fontSize: number;
  readonly showTimestamps: boolean;
  readonly onOpenAccount: (account: string, tab: 'attributes' | 'rights') => void;
  readonly onOpenComments: (name: string) => void;
}

const NO_MESSAGES: never[] = [];

/** The chat tool. Mount with the server name as `key`: commands and locks are stored per server. */
export function ChatView({
  serverName,
  chat,
  input,
  fontSize,
  showTimestamps,
  onOpenAccount,
  onOpenComments,
  onPmClick,
  onFileClick,
}: ChatViewProps) {
  const [readOnlyChannels, setReadOnlyChannels] = useState(() => loadReadOnlyChannels(serverName));
  const inputRef = useRef<HTMLInputElement>(null);
  const channel = chat.active;
  const isRcChat = channel === RC_CHAT;

  const setReadOnly = (readOnly: boolean) => {
    const others = readOnlyChannels.filter((name) => name !== channel);
    const next = readOnly ? [...others, channel] : others;
    setReadOnlyChannels(next);
    saveReadOnlyChannels(serverName, next);
  };

  const runLocally = (command: LocalCommand) => {
    if (command.type === 'open-player') onOpenAccount(command.account, command.tab);
    else if (command.type === 'open-comments') onOpenComments(command.name);
    else if (command.allChannels) chat.clearAll();
    else chat.clear(channel);
  };

  const send = async () => {
    if (!input.text.trim()) return;
    const message = input.take();
    const command = parseLocalCommand(message);
    if (command) {
      runLocally(command);
      return;
    }
    // The server echoes the message, which is how it gets into the channel.
    const result = await (isRcChat
      ? invoke('send-chat', { message })
      : invoke('send-irc-chat', { channel, message }));
    if (!result.success) {
      console.error('Could not send the message:', result.error);
      input.restore(message);
    }
  };

  return (
    <>
      <ChatPanel
        key={channel}
        channel={channel}
        messages={chat.messages[channel] ?? NO_MESSAGES}
        fontSize={fontSize}
        showTimestamps={showTimestamps}
        onPmClick={onPmClick}
        onFileClick={onFileClick}
      />
      {!isRcChat && readOnlyChannels.includes(channel) ? (
        <ReadOnlyBar onClear={() => chat.clear(channel)} onUnlock={() => setReadOnly(false)} />
      ) : (
        <ChatInputBar
          inputRef={inputRef}
          input={input}
          placeholder={isRcChat ? 'Type a command or message...' : `Message ${channel}...`}
          onSend={() => void send()}
          onMarkReadOnly={isRcChat ? undefined : () => setReadOnly(true)}
        >
          {isRcChat && (
            <QuickCommands
              serverName={serverName}
              onPick={(command) => {
                input.type(`${command} `);
                inputRef.current?.focus();
              }}
            />
          )}
        </ChatInputBar>
      )}
    </>
  );
}

function QuickCommands({
  serverName,
  onPick,
}: {
  serverName: string;
  onPick: (command: string) => void;
}) {
  const [favorites, setFavorites] = useState(loadFavorites);
  const [customCommands, setCustomCommands] = useState<readonly CustomCommand[]>(() =>
    loadCustomCommands(serverName),
  );
  const [isManaging, setIsManaging] = useState(false);

  return (
    <div className="mt-3">
      <QuickCommandsBar
        favorites={favorites}
        customCommands={customCommands}
        onCommandClick={onPick}
        onOpenCommandsDialog={() => setIsManaging(true)}
      />
      {isManaging && (
        <CommandsDialog
          serverName={serverName}
          favorites={favorites}
          onFavoritesChange={(next) => {
            setFavorites(next);
            saveFavorites(next);
          }}
          customCommands={customCommands}
          onCustomCommandsChange={setCustomCommands}
          onClose={() => setIsManaging(false)}
        />
      )}
    </div>
  );
}
