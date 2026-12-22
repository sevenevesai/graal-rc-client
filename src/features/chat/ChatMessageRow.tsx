import { memo, type ReactNode } from 'react';
import { invoke } from '../../lib/ipc';
import type { ChatMessage } from './channel-messages';
import { fileTypeStyle } from './file-type-style';
import { isStockFile } from './file-links';
import type { MessageToken } from './message-tokens';
import { classifyScanLine, type ScanLine } from './scan-lines';

export interface ChatLinkHandlers {
  readonly onPmClick: (account: string, nickname: string, playerId: number) => void;
  readonly onFileClick: (path: string) => void;
}

interface ChatMessageRowProps extends ChatLinkHandlers {
  readonly message: ChatMessage;
  readonly fontSize: number;
  readonly showTimestamps: boolean;
  readonly searchTerm: string;
}

const SOURCE_COLORS: Readonly<Record<string, string>> = {
  RC: 'text-info',
  NC: 'text-purple-600 dark:text-purple-400',
};
const PLAYER_COLOR = 'text-cyan-600 dark:text-cyan-400';

const SCAN_LINE_COLORS: Readonly<Record<NonNullable<ScanLine>, string>> = {
  section: 'text-cyan-400 font-semibold',
  script: 'text-yellow-400 font-semibold',
  match: 'text-orange-300 font-medium',
};

/** Wrap every case-insensitive occurrence of `term` in a highlight. */
function highlight(text: string, term: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const haystack = text.toLowerCase();
  const needle = term.toLowerCase();
  let end = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, end)) {
    parts.push(
      text.slice(end, at),
      <mark
        key={at}
        className="bg-yellow-300 dark:bg-yellow-600 text-gray-900 dark:text-gray-100 rounded-[2px]"
      >
        {text.slice(at, at + needle.length)}
      </mark>,
    );
    end = at + needle.length;
  }
  parts.push(text.slice(end));
  return parts;
}

function LinkIcon({ name }: { name: string }) {
  return (
    <span className="material-icons-round text-[10px] align-middle mr-0.5" aria-hidden>
      {name}
    </span>
  );
}

function FileLink({
  path,
  extension,
  onClick,
}: {
  path: string;
  extension: string;
  onClick: () => void;
}) {
  const { color, icon, label } = fileTypeStyle(extension);
  if (isStockFile(path)) {
    return (
      <span
        className={`${color} font-medium opacity-70`}
        title={`${label}: ${path} (default file - not browsable)`}
      >
        <LinkIcon name={icon} />
        {path}
      </span>
    );
  }
  return (
    <span
      className={`${color} hover:underline cursor-pointer font-medium`}
      onClick={onClick}
      title={`${label}: ${path} - Click to open in File Browser`}
    >
      <LinkIcon name={icon} />
      {path}
    </span>
  );
}

function LinkToken({
  token,
  onPmClick,
  onFileClick,
}: ChatLinkHandlers & { token: Exclude<MessageToken, { type: 'text' }> }) {
  switch (token.type) {
    case 'pm-link':
      return (
        <span
          className="text-primary hover:text-primary-dark hover:underline cursor-pointer font-semibold"
          onClick={() => onPmClick(token.account, token.nickname, token.playerId)}
          title={`Click to open PM conversation with ${token.nickname}`}
        >
          <LinkIcon name="chat" />
          {token.account}
          {token.nickname && token.nickname !== token.account && (
            <span className="opacity-70"> ({token.nickname})</span>
          )}
        </span>
      );
    case 'file-link':
      return (
        <FileLink
          path={token.path}
          extension={token.extension}
          onClick={() => onFileClick(token.path)}
        />
      );
    case 'url-link':
      return (
        <span
          className="text-info hover:underline cursor-pointer"
          onClick={() => void invoke('open-external', token.url)}
          title={`Open ${token.url} in browser`}
        >
          <LinkIcon name="open_in_new" />
          {token.url}
        </span>
      );
  }
}

export const ChatMessageRow = memo(function ChatMessageRow({
  message,
  fontSize,
  showTimestamps,
  searchTerm,
  onPmClick,
  onFileClick,
}: ChatMessageRowProps) {
  const scanLine = classifyScanLine(message.message);
  const textClass = scanLine ? SCAN_LINE_COLORS[scanLine] : undefined;

  return (
    <div
      className="console-line flex gap-2 min-w-0 px-4 py-0.5"
      style={{ fontSize: `${fontSize}px` }}
    >
      {showTimestamps && (
        <span className="text-emerald-600 dark:text-emerald-500 font-bold whitespace-nowrap shrink-0">
          [{message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}]
        </span>
      )}
      <span
        className={`font-bold whitespace-nowrap shrink-0 ${SOURCE_COLORS[message.source] ?? PLAYER_COLOR}`}
      >
        {message.source}:
      </span>
      <span className="text-gray-800 dark:text-gray-300 break-all min-w-0">
        {message.tokens.map((token, i) =>
          token.type === 'text' ? (
            <span key={i} className={textClass}>
              {/* Scan output has its own colours, which a highlight would fight. */}
              {searchTerm && !scanLine ? highlight(token.content, searchTerm) : token.content}
            </span>
          ) : (
            <LinkToken key={i} token={token} onPmClick={onPmClick} onFileClick={onFileClick} />
          ),
        )}
      </span>
    </div>
  );
});
