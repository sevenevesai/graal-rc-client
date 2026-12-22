import { expect, it } from 'vitest';
import { createEmptyLevel } from '../../src/features/level-editor/level/types';
import {
  tileDefsForLevel,
  tileDefsFromNpcs,
  type TileDefSources,
} from '../../src/features/level-editor/tileset/compose-tileset';
import {
  filterTileDefs,
  parseTileDefs,
  sortTileDefs,
  type TileDef,
} from '../../src/features/level-editor/tileset/tile-defs';
import {
  overlaysToScript,
  overlaysToTileDefsText,
} from '../../src/features/level-editor/tileset/tile-def-overlay';

const SERVER_FILE = [
  'town.png,town_,0,0,0',
  'terrain.png,,5,0,0',
  'town_water.png,town_,1,256,128',
  'common.png,,1,512,0',
  'town_north.png,town_north,4,0,0',
  '',
  'not a definition',
  'bad_number.png,town_,x,0,0',
].join('\r\n');

const images = (defs: readonly TileDef[]) => defs.map((def) => def.image);
const def = (image: string, prefix: string, type: number): TileDef => ({
  image,
  prefix,
  type,
  x: 0,
  y: 0,
});
const NO_SOURCES: TileDefSources = { server: [], weapon: null, overlays: [], levelNpcs: [] };

it('reads definitions and skips lines that are not', () => {
  const defs = parseTileDefs(SERVER_FILE);
  expect(defs).toHaveLength(5);
  expect(defs[2]).toEqual({ image: 'town_water.png', prefix: 'town_', type: 1, x: 256, y: 128 });
});

it('draws more specific prefixes and higher types later', () => {
  const defs = filterTileDefs(parseTileDefs(SERVER_FILE), 'town_north.nw');
  expect(images(sortTileDefs(defs))).toEqual([
    'town.png',
    'common.png',
    'town_water.png',
    'town_north.png',
    'terrain.png',
  ]);
});

it('applies only definitions without a prefix to other levels', () => {
  const defs = filterTileDefs(parseTileDefs(SERVER_FILE), 'cave.nw');
  expect(images(defs)).toEqual(['terrain.png', 'common.png']);
});

it('sorts all named sources together and draws level NPCs last', () => {
  const defs = tileDefsForLevel('town_a1.nw', {
    server: [def('server-terrain.png', '', 5), def('server-other.png', 'cave', 1)],
    weapon: {
      weaponName: 'weapons/Example',
      defs: [],
      warnings: [],
      lastFetched: 0,
      scriptText: 'addtiledef("script.png", "town", 1); addtiledef("script-other.png", "cave", 1);',
    },
    overlays: [def('overlay.png', 'town_a1', 1)],
    levelNpcs: [def('npc-b.png', 'cave', 5), def('npc-a.png', '', 0)],
  });
  expect(images(defs)).toEqual([
    'script.png',
    'overlay.png',
    'server-terrain.png',
    'npc-b.png',
    'npc-a.png',
  ]);
});

it('uses the stored definitions of configurations without a script', () => {
  const weapon = {
    weaponName: 'weapons/Example',
    defs: [def('this-level.png', '#L', 1), def('other.png', 'cave', 1)],
    warnings: [],
    lastFetched: 0,
  };
  expect(images(tileDefsForLevel('town.nw', { ...NO_SOURCES, weapon }))).toEqual([
    'this-level.png',
  ]);
});

it('takes level tokens in NPC scripts to mean the level the NPC is in', () => {
  const level = createEmptyLevel();
  const script = 'if (playerenters) {\r\n  addtiledef2 roof.png,#L,16*4,32;\r\n}';
  level.npcs.push({ image: '', x: 0, y: 0, script });
  expect(tileDefsFromNpcs(level, 'town_a1.nw')).toEqual([
    { image: 'roof.png', prefix: 'town_a1.nw', type: 4, x: 64, y: 32 },
  ]);
});

it('writes overlays as a script and as lines for the server file', () => {
  const overlays = [def('a.png', 'town', 1), { ...def('b.png', 'town', 4), x: 16, y: 32 }];
  expect(overlaysToScript(overlays)).toBe(
    'addtiledef("a.png", "town", 1);\naddtiledef2("b.png", "town", 16, 32);',
  );
  expect(parseTileDefs(overlaysToTileDefsText(overlays))).toEqual(overlays);
});
