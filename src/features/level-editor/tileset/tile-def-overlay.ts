import { TILE_PX } from '../level/types';
import { readStoredJson, writeStoredJson } from './stored-json';
import { TILE_DEF_TYPE, type TileDef } from './tile-defs';

/** An image the user collected for placing on tilesets. */
export interface LibraryImage {
  readonly name: string;
  readonly source:
    | { readonly kind: 'server'; readonly name: string }
    | { readonly kind: 'local'; readonly path: string; readonly name: string };
  readonly dataUrl: string;
  readonly width: number;
  readonly height: number;
  readonly addedAt: number;
}

/** A tile definition the user placed by hand. */
export interface OverlayEntry extends TileDef {
  readonly id: string;
}

const LIBRARY_KEY = 'tiledef-overlay-library';
const OVERLAYS_KEY = 'tiledef-overlays';

export const loadLibrary = () => readStoredJson<LibraryImage[]>(LIBRARY_KEY, []);
export const saveLibrary = (images: readonly LibraryImage[]) =>
  writeStoredJson(LIBRARY_KEY, images);

export const loadOverlays = () => readStoredJson<OverlayEntry[]>(OVERLAYS_KEY, []);
export const saveOverlays = (overlays: readonly OverlayEntry[]) =>
  writeStoredJson(OVERLAYS_KEY, overlays);

/** The overlays as GS2 calls. Only `addtiledef2` takes a position. */
export function overlaysToScript(overlays: readonly TileDef[]): string {
  return overlays
    .map(({ image, prefix, type, x, y }) =>
      type === TILE_DEF_TYPE.DEFAULT || type === TILE_DEF_TYPE.NEW
        ? `addtiledef("${image}", "${prefix}", ${type});`
        : `addtiledef2("${image}", "${prefix}", ${x}, ${y});`,
    )
    .join('\n');
}

/** The overlays as lines for `tiledefsOffline.txt`. */
export function overlaysToTileDefsText(overlays: readonly TileDef[]): string {
  return overlays
    .map(({ image, prefix, type, x, y }) => [image, prefix, type, x, y].join(','))
    .join('\n');
}

export function snapToTile(px: number): number {
  return Math.round(px / TILE_PX) * TILE_PX;
}
