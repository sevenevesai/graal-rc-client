import { createPerServerStore } from './stored-json';

/** The image a user chose as base tileset for one server. */
export interface PrimaryTileset {
  readonly name: string;
  /** Kept inline because the file it came from may move or disappear. */
  readonly dataUrl: string;
}

export const primaryTilesets = createPerServerStore<PrimaryTileset>(
  'graal-rc-primary-tileset-by-server',
);
