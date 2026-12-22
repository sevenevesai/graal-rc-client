import { entitiesOf, type EntityKind, type EntityRef } from '../level/entities';
import { parseNpcScriptHints, type NpcScriptHints } from '../level/npc-script-hints';
import { clamp } from '../level/tile-rect';
import { TILE_PX, type LevelData, type NpcData } from '../level/types';

/** Images by file name, holding only those that finished loading. */
export type LevelImages = ReadonlyMap<string, HTMLImageElement>;

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Links are toggled separately because they cover large areas of tiles. */
export interface EntityVisibility {
  links: boolean;
  others: boolean;
}

function isKindVisible(kind: EntityKind, visibility: EntityVisibility): boolean {
  return kind === 'link' ? visibility.links : visibility.others;
}

const UNKNOWN_NPC_SIZE_PX = 48;
/** An NPC pixel less opaque than this does not catch clicks. */
const MIN_HIT_ALPHA = 25;

/** Hints are needed on every draw. An edited NPC is a new object, so entries never go stale. */
const hintsByNpc = new WeakMap<NpcData, NpcScriptHints>();

export function npcHints(npc: NpcData): NpcScriptHints {
  let hints = hintsByNpc.get(npc);
  if (!hints) {
    hints = parseNpcScriptHints(npc.script);
    hintsByNpc.set(npc, hints);
  }
  return hints;
}

/** The image an NPC is drawn with, or an empty string. */
export function npcImageName(npc: NpcData): string {
  return (npcHints(npc).image ?? npc.image).trim();
}

/** The part of the NPC's image that is drawn, in image pixels. */
export function npcImagePart(npc: NpcData, image: HTMLImageElement | undefined): PixelRect {
  return (
    npcHints(npc).imagePart ?? {
      x: 0,
      y: 0,
      width: image?.naturalWidth ?? UNKNOWN_NPC_SIZE_PX,
      height: image?.naturalHeight ?? UNKNOWN_NPC_SIZE_PX,
    }
  );
}

/**
 * Where an NPC is drawn. The collision box from `setshape` is left out on purpose: it is often much
 * larger than the image, and would stop the user from editing the tiles below it.
 */
function npcBounds(npc: NpcData, images: LevelImages): PixelRect {
  const part = npcImagePart(npc, images.get(npcImageName(npc)));
  const scale = npcHints(npc).zoom ?? 1;
  return {
    x: npc.x * TILE_PX,
    y: npc.y * TILE_PX,
    width: part.width * scale,
    height: part.height * scale,
  };
}

function tileBounds(x: number, y: number, width: number, height: number): PixelRect {
  return { x: x * TILE_PX, y: y * TILE_PX, width: width * TILE_PX, height: height * TILE_PX };
}

/** Area an entity covers, in level pixels. */
export function entityBounds(level: LevelData, ref: EntityRef, images: LevelImages): PixelRect {
  switch (ref.kind) {
    case 'link': {
      const { x, y, width, height } = level.links[ref.index];
      return tileBounds(x, y, width, height);
    }
    case 'sign':
      return tileBounds(level.signs[ref.index].x, level.signs[ref.index].y, 1, 1);
    case 'chest':
      return tileBounds(level.chests[ref.index].x, level.chests[ref.index].y, 2, 2);
    case 'baddy':
      return tileBounds(level.baddies[ref.index].x, level.baddies[ref.index].y, 2, 3);
    case 'npc':
      return npcBounds(level.npcs[ref.index], images);
  }
}

/** Every visible entity from back to front. NPCs further down the level overlap those above. */
export function entitiesInDrawOrder(level: LevelData, visibility: EntityVisibility): EntityRef[] {
  const order: EntityRef[] = [];
  for (const kind of ['link', 'chest', 'baddy', 'sign', 'npc'] as const) {
    if (!isKindVisible(kind, visibility)) continue;
    const refs = entitiesOf(level, kind).map((_, index): EntityRef => ({ kind, index }));
    if (kind === 'npc') refs.sort((a, b) => level.npcs[a.index].y - level.npcs[b.index].y);
    order.push(...refs);
  }
  return order;
}

/** The front-most visible entity at a level pixel. */
export function findEntityAt(
  level: LevelData,
  x: number,
  y: number,
  visibility: EntityVisibility,
  images: LevelImages,
): EntityRef | null {
  const isHit = (ref: EntityRef) => {
    const bounds = entityBounds(level, ref, images);
    const isInside =
      x >= bounds.x && y >= bounds.y && x < bounds.x + bounds.width && y < bounds.y + bounds.height;
    if (!isInside || ref.kind !== 'npc') return isInside;
    return isNpcOpaqueAt(level.npcs[ref.index], x - bounds.x, y - bounds.y, images);
  };
  return entitiesInDrawOrder(level, visibility).findLast(isHit) ?? null;
}

function isNpcOpaqueAt(npc: NpcData, x: number, y: number, images: LevelImages): boolean {
  const image = images.get(npcImageName(npc));
  if (!image) return true;
  const part = npcImagePart(npc, image);
  const scale = npcHints(npc).zoom ?? 1;
  const sourceX = clamp(Math.floor(part.x + x / scale), 0, image.naturalWidth - 1);
  const sourceY = clamp(Math.floor(part.y + y / scale), 0, image.naturalHeight - 1);

  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d');
  if (!context) return true;
  context.drawImage(image, sourceX, sourceY, 1, 1, 0, 0, 1, 1);
  return context.getImageData(0, 0, 1, 1).data[3] >= MIN_HIT_ALPHA;
}
