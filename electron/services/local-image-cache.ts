/**
 * Local image sources for the level editor, so NPC sprites and tilesets render without a server
 * round trip.
 *
 * Two sources feed an in-memory `basename -> path` index, earlier hits winning on duplicates:
 * the Graal Worlds client's resource cache (auto-detected; one subfolder per server) and an
 * optional folder the user configures, such as an old client's `levels/images` tree. The same
 * Worlds cache also backs the tile picker.
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { log } from '../logger';

const IMAGE_EXTS: ReadonlySet<string> = new Set(['.png', '.gif', '.jpg', '.jpeg', '.bmp', '.mng']);
const TILE_IMAGE_EXTS: ReadonlySet<string> = new Set(['.png', '.gif', '.jpg', '.jpeg', '.bmp']);
/** Keeps a misconfigured extra folder (a whole drive) from being indexed. */
const MAX_INDEXED_FILES = 250_000;

export interface WorldsTile {
  /** Path below the server's tiles folder, `/`-separated. */
  relPath: string;
  fullPath: string;
  size: number;
}

interface CacheState {
  /** Lowercase basename to full path. */
  readonly index: Map<string, string>;
  /** Folders that existed and were scanned. */
  readonly roots: readonly string[];
  /** Milliseconds since epoch of the last rebuild; 0 if never built. */
  readonly lastBuilt: number;
}

let state: CacheState = { index: new Map(), roots: [], lastBuilt: 0 };
let scanInProgress: Promise<unknown> | null = null;

/**
 * Where the Worlds client keeps its per-server resources (Unity's `persistentDataPath`). When
 * nothing exists yet, the platform's primary location is returned so the UI can show where it
 * looked.
 */
function worldsClientRoot(): string | null {
  const home = os.homedir();
  const company = ['toonslab', 'GraalOnline Worlds'];
  let candidates: string[];
  if (process.platform === 'win32') {
    candidates = [path.join(home, 'AppData', 'LocalLow', ...company)];
  } else if (process.platform === 'darwin') {
    candidates = [
      path.join(home, 'Library', 'Application Support', ...company),
      path.join(home, 'Library', 'Caches', ...company),
    ];
  } else {
    const configHome = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
    candidates = [path.join(configHome, 'unity3d', ...company)];
  }
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? candidates[0] ?? null;
}

/** The Worlds folder also holds Unity engine internals and dated crash dumps; only the rest are servers. */
function isWorldsServerFolder(name: string): boolean {
  if (/^\d/.test(name)) return false;
  const lower = name.toLowerCase();
  return lower !== 'unity' && !lower.startsWith('backtrace');
}

function listServerFolders(root: string): string[] {
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && isWorldsServerFolder(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

/** Visit every regular file below `root` without recursion, skipping symlinks and unreadable folders. */
function walkFiles(
  root: string,
  visit: (fullPath: string, relPath: string) => boolean | void,
): void {
  const stack: Array<{ dir: string; rel: string }> = [{ dir: root, rel: '' }];
  while (stack.length > 0) {
    const { dir, rel } = stack.pop() as { dir: string; rel: string };
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue; // Unreadable folders are skipped; the cache is best effort.
    }
    for (const entry of entries) {
      // A symlink or junction cannot be told from a real folder cheaply and could loop.
      if (entry.isSymbolicLink()) continue;
      const fullPath = path.join(dir, entry.name);
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) stack.push({ dir: fullPath, rel: relPath });
      else if (entry.isFile() && visit(fullPath, relPath) === false) return;
    }
  }
}

function indexFolder(root: string, into: Map<string, string>): number {
  let added = 0;
  walkFiles(root, (fullPath) => {
    if (into.size >= MAX_INDEXED_FILES) return false;
    if (!IMAGE_EXTS.has(path.extname(fullPath).toLowerCase())) return;
    const key = path.basename(fullPath).toLowerCase();
    if (!into.has(key)) {
      into.set(key, fullPath);
      added++;
    }
  });
  return added;
}

function buildIndex(extraFolder: string | undefined): CacheState {
  const index = new Map<string, string>();
  const roots: string[] = [];

  const worlds = worldsClientRoot();
  if (worlds && fs.existsSync(worlds)) {
    let added = 0;
    try {
      for (const server of listServerFolders(worlds)) {
        added += indexFolder(path.join(worlds, server), index);
      }
    } catch {
      // The Worlds root became unreadable; index what the other source offers.
    }
    log(`[LocalImageCache] Worlds client: ${added} images`);
    roots.push(worlds);
  }

  if (extraFolder && fs.existsSync(extraFolder)) {
    log(`[LocalImageCache] Extra folder: ${indexFolder(extraFolder, index)} new images`);
    roots.push(extraFolder);
  }

  log(`[LocalImageCache] Total: ${index.size} images across ${roots.length} root(s)`);
  return { index, roots, lastBuilt: Date.now() };
}

/** Rebuild the index from scratch. Concurrent calls share one scan. */
export async function rebuildIndex(
  extraFolder: string | undefined,
): Promise<{ count: number; roots: string[] }> {
  if (scanInProgress) await scanInProgress;
  else {
    scanInProgress = Promise.resolve().then(() => {
      state = buildIndex(extraFolder);
    });
    try {
      await scanInProgress;
    } finally {
      scanInProgress = null;
    }
  }
  return { count: state.index.size, roots: [...state.roots] };
}

/** The indexed path for an image name; a name without an extension is tried with each image extension. */
export function lookup(name: string): string | null {
  if (!name) return null;
  const lower = name.toLowerCase();
  const direct = state.index.get(lower);
  if (direct) return direct;
  if (path.extname(lower) !== '') return null;
  for (const ext of IMAGE_EXTS) {
    const hit = state.index.get(lower + ext);
    if (hit) return hit;
  }
  return null;
}

export function getStats(): {
  count: number;
  roots: string[];
  lastBuilt: number;
  toonslabDetected: boolean;
} {
  const worlds = worldsClientRoot();
  return {
    count: state.index.size,
    roots: [...state.roots],
    lastBuilt: state.lastBuilt,
    toonslabDetected: worlds !== null && fs.existsSync(worlds),
  };
}

function scanTiles(tilesDir: string): WorldsTile[] {
  const tiles: WorldsTile[] = [];
  walkFiles(tilesDir, (fullPath, relPath) => {
    if (!TILE_IMAGE_EXTS.has(path.extname(fullPath).toLowerCase())) return;
    try {
      tiles.push({ relPath, fullPath, size: fs.statSync(fullPath).size });
    } catch {
      // The file vanished or is unreadable; leave it out of the picker.
    }
  });
  return tiles.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

function tilesIn(root: string, serverFolder: string): WorldsTile[] {
  const tilesDir = path.join(root, serverFolder, 'levels', 'tiles');
  return fs.existsSync(tilesDir) ? scanTiles(tilesDir) : [];
}

function requireWorldsRoot(): string {
  const root = worldsClientRoot();
  if (!root || !fs.existsSync(root)) throw new Error('Worlds client folder not found');
  return root;
}

/**
 * The Worlds server folders, the one best matching `serverName` (exact name first, then a
 * partial match either way, case-insensitive), and that folder's tiles.
 */
export function listWorldsTiles(serverName: string | undefined): {
  root: string;
  candidates: string[];
  matched: string | null;
  tiles: WorldsTile[];
} {
  const root = requireWorldsRoot();
  const candidates = listServerFolders(root);
  const needle = (serverName ?? '').toLowerCase();
  const matched = needle
    ? (candidates.find((folder) => folder.toLowerCase() === needle) ??
      candidates.find(
        (folder) => folder.toLowerCase().includes(needle) || needle.includes(folder.toLowerCase()),
      ) ??
      null)
    : null;
  return { root, candidates, matched, tiles: matched ? tilesIn(root, matched) : [] };
}

export function listWorldsServerTiles(serverFolder: string): WorldsTile[] {
  return tilesIn(requireWorldsRoot(), serverFolder);
}
