import type { NpcServerStatus } from '../features/connect/use-connection';
import type { TabStrip } from './tool-tabs';
import { ToolTabs } from './ToolTabs';

interface HeaderProps {
  readonly serverName: string;
  readonly account: string;
  readonly playerCount: number;
  readonly npcServer: NpcServerStatus;
  readonly tabs: TabStrip;
  readonly onOpenPlayers: () => void;
  readonly onAnnounce: () => void;
  readonly onOpenSettings: () => void;
  readonly onDisconnect: () => void;
}

const STATUS_DOT_COLORS: Readonly<Record<NpcServerStatus['status'], string>> = {
  connected: 'bg-emerald-500',
  connecting: 'bg-warning animate-pulse',
  failed: 'bg-danger',
};

export function Header({
  serverName,
  account,
  playerCount,
  npcServer,
  tabs,
  onOpenPlayers,
  onAnnounce,
  onOpenSettings,
  onDisconnect,
}: HeaderProps) {
  return (
    <header
      data-region="header"
      className="relative border-b border-theme-border shadow-sm z-20 shrink-0 mt-10"
    >
      {/* One image per theme, so switching can fade between them. */}
      <div className="banner-image banner-light" aria-hidden />
      <div className="banner-image banner-dark" aria-hidden />
      <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-[2px] z-[1]" />

      <div className="relative z-10 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="h-11 w-11 bg-gradient-to-br from-primary/30 to-emerald-600/20 rounded-xl flex items-center justify-center border border-primary/40 shadow-lg shadow-primary/10">
              <span className="material-icons-round text-primary text-2xl">dns</span>
            </div>
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-slate-900 ${STATUS_DOT_COLORS[npcServer.status]}`}
            />
          </div>
          <div>
            <h1 className="font-display font-bold text-xl tracking-wide text-white">
              {serverName}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <button
                onClick={onOpenPlayers}
                className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-800/60 border border-slate-700/50 hover:bg-slate-700/60 hover:border-primary/50 transition-colors"
              >
                <span className="material-icons-round text-primary text-sm">group</span>
                <span className="text-xs font-medium text-slate-300">
                  {playerCount} <span className="text-slate-500">online</span>
                </span>
              </button>
              <NpcServerBadge npcServer={npcServer} />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {npcServer.status === 'connected' && (
            <button
              onClick={onAnnounce}
              className="p-2 rounded-lg hover:bg-warning/25 text-warning transition-colors"
              title="Send Server Announcement"
            >
              <span className="material-icons-round">campaign</span>
            </button>
          )}
          <span className="text-sm font-medium text-white">{account}</span>
          <div className="w-px h-6 bg-slate-600 mx-2" />
          <button
            onClick={onOpenSettings}
            className="p-2 rounded-lg hover:bg-slate-700/60 text-slate-400 hover:text-white transition-colors"
            title="Settings"
            data-tutorial="header-settings-button"
          >
            <span className="material-icons-round">settings</span>
          </button>
          <button
            onClick={onDisconnect}
            className="p-2 rounded-lg hover:bg-danger/25 text-danger transition-colors"
            title="Disconnect"
          >
            <span className="material-icons-round">power_settings_new</span>
          </button>
        </div>
      </div>
      <ToolTabs {...tabs} />
    </header>
  );
}

function NpcServerBadge({ npcServer: { status, message } }: { npcServer: NpcServerStatus }) {
  if (status === 'connected') return null;
  const isConnecting = status === 'connecting';
  return (
    <div
      title={message}
      className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium border ${
        isConnecting
          ? 'bg-warning/25 text-warning border-warning/50'
          : 'bg-danger/25 text-danger border-danger/50'
      }`}
    >
      <span className="material-icons-round text-sm">
        {isConnecting ? 'sync' : 'error_outline'}
      </span>
      {isConnecting ? 'Connecting NC...' : 'NC Unavailable'}
    </div>
  );
}
