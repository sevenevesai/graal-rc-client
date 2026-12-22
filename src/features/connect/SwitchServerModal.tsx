import { memo, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ServerInfo } from '../../../shared/server';
import { countPlayers, findServers } from './server-list';
import { Spinner } from './Spinner';
import { SwitchServerRow } from './SwitchServerRow';

interface SwitchServerModalProps {
  readonly servers: readonly ServerInfo[];
  readonly currentServer: string | null;
  /** Name of the server being switched to. The dialog cannot be closed meanwhile. */
  readonly switchingTo: string | null;
  readonly onSwitch: (server: ServerInfo) => void;
  readonly onRefresh: () => Promise<unknown>;
  readonly onClose: () => void;
}

/**
 * Pick another server without logging out. Memoized because its parent renders on every chat
 * message, and hundreds arrive while a server connects.
 */
export const SwitchServerModal = memo(function SwitchServerModal({
  servers,
  currentServer,
  switchingTo,
  onSwitch,
  onRefresh,
  onClose,
}: SwitchServerModalProps) {
  const [query, setQuery] = useState('');
  const [selectedName, setSelectedName] = useState(currentServer);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const isSwitching = switchingTo !== null;
  const found = useMemo(() => findServers(servers, query), [servers, query]);

  const refresh = async () => {
    setIsRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setIsRefreshing(false);
    }
  };

  const close = () => {
    if (!isSwitching) onClose();
  };
  const connect = (server: ServerInfo) => {
    if (isSwitching) return;
    if (server.name === currentServer) onClose();
    else onSwitch(server);
  };
  const moveSelection = (step: 1 | -1) => {
    if (found.length === 0) return;
    const index = Math.max(
      0,
      found.findIndex(({ name }) => name === selectedName),
    );
    setSelectedName(found[(index + step + found.length) % found.length].name);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const actions: Record<string, () => void> = {
      Escape: close,
      Enter: () => {
        const server = found.find(({ name }) => name === selectedName);
        if (server) connect(server);
      },
      ArrowDown: () => moveSelection(1),
      ArrowUp: () => moveSelection(-1),
    };
    const action = actions[e.key];
    if (!action) return;
    e.preventDefault();
    action();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="bg-slate-900 border border-slate-700 rounded-xl shadow-2xl w-full max-w-3xl mx-4 flex flex-col h-[min(80vh,700px)]">
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <span className="material-icons-round text-primary">swap_horiz</span>
            <div>
              <h2 className="text-lg font-semibold text-white">Switch Server</h2>
              <p className="text-xs text-slate-500">
                Currently on <span className="text-slate-300">{currentServer}</span>
                <span className="text-slate-600">
                  {' '}
                  · {servers.length} servers · {countPlayers(servers)} players online
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <HeaderButton
              icon="refresh"
              title="Refresh server list"
              isSpinning={isRefreshing}
              disabled={isRefreshing || isSwitching}
              onClick={() => void refresh()}
            />
            <HeaderButton icon="close" title="Close" disabled={isSwitching} onClick={onClose} />
          </div>
        </div>

        <div className="flex-shrink-0 px-6 pt-4 pb-2">
          <div className="relative">
            <span className="material-icons-round absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-lg pointer-events-none">
              search
            </span>
            <input
              type="text"
              placeholder="Search servers..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
              className="w-full pl-10 pr-4 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20"
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2">
          {found.length === 0 && (
            <div className="py-12 text-center text-slate-500 text-sm">
              {emptyText(isRefreshing, servers.length)}
            </div>
          )}
          {found.map((server, i) => (
            <SwitchServerRow
              key={`${server.name}-${i}`}
              server={server}
              isSelected={server.name === selectedName}
              isCurrent={server.name === currentServer}
              switchingTo={switchingTo}
              onSelect={() => setSelectedName(server.name)}
              onConnect={() => connect(server)}
            />
          ))}
        </div>

        <div className="flex-shrink-0 px-6 py-2 border-t border-slate-700 text-[11px] text-slate-500 flex items-center justify-between">
          <span className="flex items-center gap-1">
            <Key>↑↓</Key> navigate <Key>Enter</Key> connect <Key>Esc</Key> close <Key>F8</Key>{' '}
            toggle
          </span>
          {isSwitching && (
            <span className="flex items-center gap-1 text-primary">
              <Spinner className="w-3 h-3" />
              Switching to {switchingTo}…
            </span>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
});

function emptyText(isRefreshing: boolean, serverCount: number): string {
  if (isRefreshing) return 'Loading servers…';
  if (serverCount === 0) return 'No servers loaded. Click refresh to try again.';
  return 'No servers match your search.';
}

function HeaderButton({
  icon,
  title,
  isSpinning = false,
  disabled,
  onClick,
}: {
  icon: string;
  title: string;
  isSpinning?: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
    >
      <span className={`material-icons-round text-xl ${isSpinning ? 'animate-spin' : ''}`}>
        {icon}
      </span>
    </button>
  );
}

function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-700 rounded text-slate-400">
      {children}
    </kbd>
  );
}
