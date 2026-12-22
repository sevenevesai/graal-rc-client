import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '../../../lib/ipc';
import type { StitchedCell } from '../level/cells';
import type { ImageCache } from '../render/image-cache';
import { redrawAllLayers } from '../render/layer-canvas';
import {
  composeTileset,
  tileDefsForLevel,
  tileDefsFromNpcs,
  type TileDefSources,
} from '../tileset/compose-tileset';
import { parseTileDefs, type TileDef } from '../tileset/tile-defs';
import { loadOverlays, saveOverlays, type OverlayEntry } from '../tileset/tile-def-overlay';
import { weaponTileDefs } from '../tileset/weapon-tile-defs-config';
import type { CellStore } from './cell-store';
import { usePerServerValue } from './use-per-server-value';

const TILE_DEFS_PATH = 'levels/tiledefs/tiledefsOffline.txt';

async function downloadServerTileDefs(): Promise<TileDef[]> {
  try {
    const result = await invoke('file-browser-download', { path: TILE_DEFS_PATH, silent: true });
    return result.success ? parseTileDefs(atob(result.data)) : [];
  } catch (error) {
    console.warn(`Could not download ${TILE_DEFS_PATH}:`, error);
    return [];
  }
}

type CompositionInputs = Omit<TileDefSources, 'levelNpcs'> & { base: CanvasImageSource | null };

/**
 * Keeps every cell's tileset composed from the base tileset and all tile definitions. Changing any
 * of them recomposes the whole map.
 */
export function useTileDefs(
  store: CellStore,
  images: ImageCache,
  serverName: string,
  base: CanvasImageSource | null,
) {
  const [server, setServer] = useState<TileDef[]>([]);
  const [weapon, setWeapon] = usePerServerValue(weaponTileDefs, serverName);
  const [overlays, setOverlays] = useState<OverlayEntry[]>(loadOverlays);
  const inputs = useRef<CompositionInputs>({ base, server, weapon, overlays });

  const composeCell = useCallback(
    async (cell: StitchedCell) => {
      const { base, ...sources } = inputs.current;
      if (!base || cell.loadError !== null) return;
      cell.tileset ??= base;
      const id = ++cell.compositionId;
      const levelNpcs = [...store.cells.values()].flatMap(({ npcTileDefs }) => npcTileDefs);
      const defs = tileDefsForLevel(cell.key, { ...sources, levelNpcs });
      const composed = await composeTileset(base, defs, (name) => images.load(name));
      if (cell.compositionId !== id) return;
      cell.tileset = composed.image;
      cell.appliedTileDefs = composed.appliedDefs;
      redrawAllLayers(cell);
      store.refresh();
    },
    [store, images],
  );

  const composeAll = useCallback(() => {
    for (const cell of store.cells.values()) void composeCell(cell);
  }, [store, composeCell]);

  useEffect(() => {
    inputs.current = { base, server, weapon, overlays };
    composeAll();
  }, [base, server, weapon, overlays, composeAll]);

  useEffect(() => {
    let isCurrent = true;
    void downloadServerTileDefs().then((defs) => {
      if (isCurrent) setServer(defs);
    });
    return () => {
      isCurrent = false;
    };
  }, [serverName]);

  useEffect(() => saveOverlays(overlays), [overlays]);

  /** Compose a cell that was just loaded, and the rest of the map if its NPCs affect it. */
  const adoptCell = useCallback(
    (cell: StitchedCell) => {
      cell.npcTileDefs = tileDefsFromNpcs(cell.level, cell.key);
      if (cell.npcTileDefs.length > 0) composeAll();
      else void composeCell(cell);
    },
    [composeAll, composeCell],
  );

  /** Call after the NPCs of a cell changed. */
  const refreshNpcTileDefs = useCallback(
    (cell: StitchedCell) => {
      cell.npcTileDefs = tileDefsFromNpcs(cell.level, cell.key);
      composeAll();
    },
    [composeAll],
  );

  /** Use an image from the user's library wherever a definition names it. */
  const registerImage = useCallback(
    (name: string, image: HTMLImageElement) => {
      images.register(name, image);
      if (inputs.current.overlays.some((overlay) => overlay.image === name)) composeAll();
    },
    [images, composeAll],
  );

  return {
    adoptCell,
    refreshNpcTileDefs,
    registerImage,
    weapon,
    setWeapon,
    overlays,
    setOverlays,
  };
}
