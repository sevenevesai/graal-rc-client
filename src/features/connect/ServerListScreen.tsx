import { useMemo, useState } from 'react';
import type { ServerInfo } from '../../../shared/server';
import { TitleBar } from '../../app/TitleBar';
import { CyclingBackground } from '../../components/CyclingBackground';
import { countPlayers, findServers } from './server-list';
import { ServerRow } from './ServerRow';
import { Spinner } from './Spinner';

interface ServerListScreenProps {
  readonly servers: readonly ServerInfo[];
  readonly account: string;
  /** Name of the server being logged in to. */
  readonly connectingTo: string | null;
  readonly onConnect: (server: ServerInfo) => void;
  readonly onCancelConnect: () => void;
  readonly onBack: () => void;
}

export function ServerListScreen({
  servers,
  account,
  connectingTo,
  onConnect,
  onCancelConnect,
  onBack,
}: ServerListScreenProps) {
  const [query, setQuery] = useState('');
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const found = useMemo(() => findServers(servers, query), [servers, query]);
  const selected = servers.find(({ name }) => name === selectedName);

  const connect = (server: ServerInfo) => {
    if (connectingTo === null) onConnect(server);
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <CyclingBackground />
      <TitleBar showMinimize={false} />
      <div className="absolute inset-0 bg-black/40 pointer-events-none -z-[5]" />

      <div className="relative z-10 mt-10 flex-shrink-0 border-b border-slate-700/50 bg-slate-900/60 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 py-2 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
            >
              <span className="material-icons-round text-xl">arrow_back</span>
              <span className="text-sm">Back</span>
            </button>
            <div className="h-6 w-px bg-slate-700" />
            <h1 className="text-xl font-display scanline-text uppercase tracking-wider">
              Select Server
            </h1>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-slate-400">
              Logged in as <span className="text-primary font-medium">{account}</span>
            </span>
            <div className="h-4 w-px bg-slate-700" />
            <span className="text-slate-500">
              {servers.length} servers | {countPlayers(servers)} players online
            </span>
          </div>
        </div>
      </div>

      <div className="relative z-10 flex-1 min-h-0 max-w-5xl mx-auto w-full px-6 py-4 flex flex-col">
        <div className="relative mb-4 flex-shrink-0">
          <span className="material-icons-round absolute left-3 top-1/2 z-10 -translate-y-1/2 text-lg text-slate-500">
            search
          </span>
          <input
            type="text"
            placeholder="Search servers..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-900/50 backdrop-blur-sm border border-slate-700/50 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-colors"
          />
        </div>

        <div className="flex-1 min-h-0 bg-slate-900/50 backdrop-blur-sm border border-slate-700/50 rounded-lg overflow-hidden flex flex-col">
          <div className="flex-shrink-0 grid grid-cols-[1fr_100px_100px] gap-4 px-4 py-2.5 bg-slate-800/50 border-b border-slate-700/50 text-xs font-medium text-slate-500 uppercase tracking-wider">
            <div>Server</div>
            <div className="text-center">Players</div>
            <div className="text-center">Type</div>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {found.length === 0 && (
              <div className="py-12 text-center text-slate-500">
                {query ? 'No servers match your search' : 'No servers available'}
              </div>
            )}
            {found.map((server, i) => (
              <ServerRow
                // The list can hold two servers with the same name.
                key={`${server.name}-${i}`}
                server={server}
                isSelected={server.name === selectedName}
                isConnecting={server.name === connectingTo}
                onSelect={() => setSelectedName(server.name)}
                onConnect={() => connect(server)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="relative z-10 flex-shrink-0 border-t border-slate-700/50 bg-slate-900/60 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="text-sm text-slate-500">
            <SelectionStatus connectingTo={connectingTo} selected={selected} />
          </div>
          {connectingTo !== null ? (
            <button
              onClick={onCancelConnect}
              className="px-6 py-2.5 rounded-lg font-medium transition-all flex items-center gap-2 bg-slate-800/50 border border-slate-700/50 text-slate-400 hover:bg-danger/20 hover:border-danger/50 hover:text-danger"
            >
              <span className="material-icons-round text-base">close</span>
              Cancel
            </button>
          ) : (
            <button
              onClick={() => selected && connect(selected)}
              disabled={!selected}
              className={`px-6 py-2.5 rounded-lg font-medium transition-all ${
                selected
                  ? 'bg-primary hover:bg-primary-dark text-white shadow-lg shadow-primary/20'
                  : 'bg-slate-700 text-slate-500 cursor-not-allowed'
              }`}
            >
              Connect
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function SelectionStatus({
  connectingTo,
  selected,
}: {
  connectingTo: string | null;
  selected: ServerInfo | undefined;
}) {
  if (connectingTo !== null) {
    return (
      <span className="flex items-center gap-2">
        <Spinner />
        <span>
          Connecting to <span className="text-primary font-medium">{connectingTo}</span>...
        </span>
      </span>
    );
  }
  if (!selected) return <>Double-click a server to connect, or select and click Connect</>;
  return (
    <span>
      Selected: <span className="text-white font-medium">{selected.name}</span>
      <span className="text-slate-600 ml-2">({selected.playercount} players)</span>
    </span>
  );
}
