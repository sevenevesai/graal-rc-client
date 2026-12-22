import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CommandRow } from './CommandRow';
import { CommandSection } from './CommandSection';
import { saveCustomCommands, type CustomCommand } from './command-storage';
import { CustomCommandsSection } from './CustomCommandsSection';
import { customFavoriteKey, resolveFavorites, type FavoriteCommand } from './favorites';
import { RC_COMMANDS, type RcCommand } from './rc-commands';

interface CommandsDialogProps {
  readonly serverName: string;
  readonly favorites: readonly string[];
  readonly onFavoritesChange: (favorites: string[]) => void;
  readonly customCommands: readonly CustomCommand[];
  readonly onCustomCommandsChange: (commands: readonly CustomCommand[]) => void;
  readonly onClose: () => void;
}

const RC_SERVER_COMMANDS = RC_COMMANDS.filter(({ category }) => category === 'rc');
const NPC_SERVER_COMMANDS = RC_COMMANDS.filter(({ category }) => category === 'npc');

function search<T extends { command: string; description: string; label?: string }>(
  commands: readonly T[],
  query: string,
): T[] {
  const needle = query.toLowerCase();
  return commands.filter(({ command, description, label = '' }) =>
    [command, description, label].some((text) => text.toLowerCase().includes(needle)),
  );
}

/** Browse the server's commands, pick favorites for the quick bar, and define custom commands. */
export function CommandsDialog({
  serverName,
  favorites,
  onFavoritesChange,
  customCommands,
  onCustomCommandsChange,
  onClose,
}: CommandsDialogProps) {
  const [query, setQuery] = useState('');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const found = useMemo(
    () => ({
      favorites: search(resolveFavorites(favorites, customCommands), query),
      custom: search(customCommands, query),
      rc: search(RC_SERVER_COMMANDS, query),
      npc: search(NPC_SERVER_COMMANDS, query),
    }),
    [favorites, customCommands, query],
  );
  const isEmpty = Object.values(found).every((commands) => commands.length === 0);

  useEffect(() => {
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  const toggleFavorite = (key: string) =>
    onFavoritesChange(
      favorites.includes(key) ? favorites.filter((f) => f !== key) : [...favorites, key],
    );

  const changeCustomCommands = (commands: readonly CustomCommand[]) => {
    saveCustomCommands(serverName, commands);
    onCustomCommandsChange(commands);
  };
  const saveCustom = (saved: CustomCommand) => {
    const exists = customCommands.some(({ id }) => id === saved.id);
    changeCustomCommands(
      exists
        ? customCommands.map((command) => (command.id === saved.id ? saved : command))
        : [...customCommands, saved],
    );
  };
  const deleteCustom = (id: string) => {
    onFavoritesChange(favorites.filter((key) => key !== customFavoriteKey(id)));
    changeCustomCommands(customCommands.filter((command) => command.id !== id));
  };

  const row = (key: string, command: RcCommand | FavoriteCommand) => (
    <CommandRow
      key={key}
      command={command.command}
      params={command.params}
      description={command.description}
      source={'source' in command ? command.source : undefined}
      isFavorite={favorites.includes(key)}
      isExpanded={expandedKey === key}
      onToggleExpand={() => setExpandedKey(expandedKey === key ? null : key)}
      onToggleFavorite={() => toggleFavorite(key)}
    />
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl w-full max-w-2xl mx-4 max-h-[80vh] flex flex-col">
        <DialogHeader
          serverName={serverName}
          query={query}
          onQueryChange={setQuery}
          onClose={onClose}
        />

        <div className="flex-1 overflow-y-auto p-4 space-y-1 min-h-0">
          {found.favorites.length > 0 && (
            <CommandSection
              id="favorites"
              icon="star"
              iconColor="text-warning"
              title="Favorites"
              count={found.favorites.length}
            >
              {found.favorites.map((favorite) => row(favorite.key, favorite))}
            </CommandSection>
          )}
          <CustomCommandsSection
            serverName={serverName}
            commands={found.custom}
            isFavorite={(id) => favorites.includes(customFavoriteKey(id))}
            onToggleFavorite={(id) => toggleFavorite(customFavoriteKey(id))}
            onSave={saveCustom}
            onDelete={deleteCustom}
          />
          {found.rc.length > 0 && (
            <CommandSection
              id="rc"
              icon="dns"
              iconColor="text-info"
              title="RC Server"
              count={found.rc.length}
            >
              {found.rc.map((command) => row(command.command, command))}
            </CommandSection>
          )}
          {found.npc.length > 0 && (
            <CommandSection
              id="npc"
              icon="memory"
              iconColor="text-purple-500"
              title="NPC Server"
              count={found.npc.length}
            >
              {found.npc.map((command) => row(command.command, command))}
            </CommandSection>
          )}
          {isEmpty && (
            <div className="text-center py-8 text-gray-400 dark:text-slate-500">
              <span className="material-icons-round text-4xl mb-2 block">search_off</span>
              <p>No commands match your search</p>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-theme-border shrink-0 flex items-center justify-between text-xs text-gray-400 dark:text-slate-500">
          <span>
            {RC_COMMANDS.length + customCommands.length} commands total
            {customCommands.length > 0 && ` (${customCommands.length} custom)`}
          </span>
          <span>{favorites.length} favorites</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function DialogHeader({
  serverName,
  query,
  onQueryChange,
  onClose,
}: {
  serverName: string;
  query: string;
  onQueryChange: (query: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="px-5 py-4 border-b border-theme-border shrink-0">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <span className="material-icons-round text-primary">terminal</span>
          </div>
          <div>
            <h3 className="font-semibold text-theme-text">RC Commands</h3>
            <p className="text-xs text-theme-muted">
              Star commands to add them to quick access &middot; {serverName}
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-lg hover:bg-hover-light dark:hover:bg-hover-dark text-gray-400 transition-colors"
          title="Close"
        >
          <span className="material-icons-round">close</span>
        </button>
      </div>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 material-icons-round text-gray-400 text-lg">
          search
        </span>
        <input
          type="text"
          placeholder="Search commands..."
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          autoFocus
          className="w-full pl-10 pr-4 py-2 bg-inset-light dark:bg-inset-dark border-0 rounded-lg text-sm text-theme-text placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/50"
        />
      </div>
    </div>
  );
}
