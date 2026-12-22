import { expect, it } from 'vitest';
import {
  detectGridNaming,
  detectNeighbors,
  linkedNeighbors,
} from '../../src/features/level-editor/level/stitching';
import { createEmptyLevel, type Link } from '../../src/features/level-editor/level/types';

const siblings = (...names: string[]) => new Map(names.map((name) => [name.toLowerCase(), name]));

function levelWithLinks(...links: [dest: string, x: number, y: number, w: number, h: number][]) {
  const level = createEmptyLevel();
  level.links = links.map(([dest, x, y, width, height]): Link => ({
    dest,
    x,
    y,
    width,
    height,
    destx: '0',
    desty: '0',
  }));
  return level;
}

it.each([
  { name: 'town-b2.nw', east: 'town-c2.nw', south: 'town-b3.nw' },
  { name: 'ruins_d1.nw', east: 'ruins_e1.nw', south: 'ruins_d2.nw' },
  { name: 'island_i-04.nw', east: 'island_j-04.nw', south: 'island_i-05.nw' },
  { name: 'levela1.nw', east: 'levelb1.nw', south: 'levela2.nw' },
  { name: 'town_0_-1.nw', east: 'town_1_-1.nw', south: 'town_0_0.nw' },
])('recognises the naming scheme of $name', ({ name, east, south }) => {
  const nameAt = detectGridNaming(name);
  expect(nameAt?.(0, 0)).toBe(name);
  expect(nameAt?.(1, 0)).toBe(east);
  expect(nameAt?.(0, 1)).toBe(south);
});

it('has no names beyond the first and last column or above the first row', () => {
  expect(detectGridNaming('town-a0.nw')?.(-1, 0)).toBeNull();
  expect(detectGridNaming('town-a0.nw')?.(0, -1)).toBeNull();
  expect(detectGridNaming('town-z0.nw')?.(1, 0)).toBeNull();
});

it('finds no scheme in ordinary names', () => {
  expect(detectGridNaming('lobby.nw')).toBeNull();
});

it.each([
  { side: 'east', link: [63, 0, 1, 64], offset: { gridX: 1, gridY: 0 } },
  { side: 'west', link: [0, 0, 1, 64], offset: { gridX: -1, gridY: 0 } },
  { side: 'south', link: [0, 63, 64, 1], offset: { gridX: 0, gridY: 1 } },
  { side: 'north', link: [0, 0, 64, 1], offset: { gridX: 0, gridY: -1 } },
] as const)('takes a link along the $side border as a neighbour', ({ link, offset }) => {
  const level = levelWithLinks(['cave.nw', ...link]);
  const input = { levelName: 'hill.nw', level, siblings: siblings('cave.nw', 'hill.nw') };
  expect(linkedNeighbors(input)).toEqual([{ levelName: 'cave.nw', offset }]);
});

it('ignores doors, links to itself and links to files that are not in the folder', () => {
  const level = levelWithLinks(
    ['house.nw', 30, 30, 2, 2],
    ['Hill.nw', 63, 0, 1, 64],
    ['missing.nw', 0, 0, 1, 64],
  );
  const input = { levelName: 'hill.nw', level, siblings: siblings('house.nw', 'hill.nw') };
  expect(linkedNeighbors(input)).toEqual([]);
});

it('combines both signals, prefers the grid, and uses the spelling of the server', () => {
  const level = levelWithLinks(
    ['town-c2.nw', 0, 0, 1, 64],
    ['tower.nw', 0, 0, 64, 1],
    ['TOWN-B3.NW', 0, 63, 64, 1],
  );
  const neighbors = detectNeighbors({
    levelName: 'town-b2.nw',
    level,
    siblings: siblings('town-b2.nw', 'Town-C2.nw', 'town-b3.nw', 'tower.nw', 'town-e5.nw'),
  });
  expect(Object.fromEntries(neighbors)).toEqual({
    'Town-C2.nw': { gridX: 1, gridY: 0 },
    'town-b3.nw': { gridX: 0, gridY: 1 },
    'tower.nw': { gridX: 0, gridY: -1 },
  });
});
