import { invoke } from '../../../lib/ipc';
import { loadSettings } from '../../settings/app-settings';
import type { ImageCache } from '../render/image-cache';
import { decodeImage, imageDataUrl } from '../render/image-data';
import { createPlaceholderTileset } from './placeholder-tileset';
import type { PrimaryTileset } from './primary-tileset';

/** File name of the game's standard tileset. */
const STANDARD_TILESET = 'pics1.png';

export interface BaseTileset {
  image: CanvasImageSource;
  origin: 'primary' | 'server' | 'game install' | 'placeholder';
  name: string;
}

async function downloadTileset(path: string): Promise<HTMLImageElement | null> {
  try {
    const result = await invoke('file-browser-download', { path, silent: true });
    return result.success ? await decodeImage(imageDataUrl(path, result.data)) : null;
  } catch (error) {
    console.warn(`Could not download tileset ${path}:`, error);
    return null;
  }
}

/**
 * The first tileset available from: the image chosen for this server, the path in the settings, the
 * user's game install, and a generated placeholder. The game's own tileset is not distributed with
 * the app.
 */
export async function loadBaseTileset(
  primary: PrimaryTileset | null,
  images: ImageCache,
): Promise<BaseTileset> {
  if (primary) {
    const image = await decodeImage(primary.dataUrl);
    if (image) return { image, origin: 'primary', name: primary.name };
  }

  const serverPath = loadSettings().levelEditorTilesetPath || STANDARD_TILESET;
  const downloaded = await downloadTileset(serverPath);
  if (downloaded) return { image: downloaded, origin: 'server', name: serverPath };

  const installed = await images.load(STANDARD_TILESET);
  if (installed) return { image: installed, origin: 'game install', name: STANDARD_TILESET };

  return { image: createPlaceholderTileset(), origin: 'placeholder', name: 'placeholder' };
}
