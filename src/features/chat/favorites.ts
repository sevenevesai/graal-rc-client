import type { CustomCommand } from './command-storage';
import { RC_COMMANDS } from './rc-commands';

/** A favorite, looked up: built-in or custom, ready to show. */
export interface FavoriteCommand {
  readonly key: string;
  readonly label: string;
  readonly command: string;
  readonly params?: string;
  readonly description: string;
  readonly source: 'rc' | 'npc' | 'custom';
}

const CUSTOM_PREFIX = 'custom:';

/** Favorites are stored as command names for built-in commands and as this key for custom ones. */
export function customFavoriteKey(id: string): string {
  return CUSTOM_PREFIX + id;
}

/** Look up stored favorites. Custom commands of other servers are left out. */
export function resolveFavorites(
  favorites: readonly string[],
  customCommands: readonly CustomCommand[],
): FavoriteCommand[] {
  return favorites.flatMap((key): FavoriteCommand[] => {
    const custom = customCommands.find(({ id }) => customFavoriteKey(id) === key);
    if (custom) return [{ ...custom, key, source: 'custom' }];
    const builtIn = RC_COMMANDS.find(({ command }) => command === key);
    if (!builtIn) return [];
    return [{ ...builtIn, key, label: builtIn.command, source: builtIn.category }];
  });
}
