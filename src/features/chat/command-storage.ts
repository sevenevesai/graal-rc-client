/** A command the user defined, kept per server. */
export interface CustomCommand {
  readonly id: string;
  readonly label: string;
  readonly command: string;
  readonly description: string;
}

const FAVORITES_KEY = 'rc-command-favorites';
const CUSTOM_COMMANDS_KEY = 'rc-custom-commands';
const COLLAPSED_SECTIONS_KEY = 'rc-commands-collapsed';

const DEFAULT_FAVORITES = ['/find', '/warp', '/kick', '/updatelevel', '/npc'];

function read<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch (error) {
    console.warn(`Ignoring unreadable ${key}:`, error);
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function loadFavorites(): string[] {
  return read(FAVORITES_KEY, DEFAULT_FAVORITES);
}

export function saveFavorites(favorites: readonly string[]): void {
  write(FAVORITES_KEY, favorites);
}

export function loadCustomCommands(serverName: string): CustomCommand[] {
  return read<Record<string, CustomCommand[]>>(CUSTOM_COMMANDS_KEY, {})[serverName] ?? [];
}

export function saveCustomCommands(serverName: string, commands: readonly CustomCommand[]): void {
  write(CUSTOM_COMMANDS_KEY, { ...read(CUSTOM_COMMANDS_KEY, {}), [serverName]: commands });
}

export function loadCollapsedSections(): Record<string, boolean> {
  return read(COLLAPSED_SECTIONS_KEY, {});
}

export function saveCollapsedSections(collapsed: Record<string, boolean>): void {
  write(COLLAPSED_SECTIONS_KEY, collapsed);
}
