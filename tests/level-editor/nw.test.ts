import { expect, it } from 'vitest';
import { decodeLevel, encodeLevel } from '../../src/features/level-editor/level/level-transfer';
import { parseNw, serializeNw } from '../../src/features/level-editor/level/nw';
import { layerIndex } from '../../src/features/level-editor/level/tile-codec';
import { createEmptyLevel, EMPTY_TILE } from '../../src/features/level-editor/level/types';

const SAMPLE = [
  'GLEVNW01',
  'BOARD 0 0 3 0 AAABAC',
  'BOARD 60 0 4 0 //////Pd',
  'BOARD 10 63 1 1 BA',
  'LAYERNAME 1 Roof tiles',
  'LINK town-b1.nw 63 0 1 64 0 playery',
  'SIGN 5 6',
  'Welcome!\r\n\r\nMind the gap.',
  'SIGNEND',
  'CHEST 7 8 bombs 2',
  'BADDY 9 10 3',
  'Hello',
  '',
  'Bye',
  'BADDYEND',
  'NPC - 11 12',
  'if (created) {\r\n  message Hi;\r\n}',
  'NPCEND',
  'NPC door.png -3 14',
  'setshape 1,32,32;',
  'NPCEND',
  '',
].join('\n');

it('reads tiles, layers and entities', () => {
  const level = parseNw(SAMPLE);
  const [base, roof] = level.layers;
  expect([...base.tiles.slice(0, 4)]).toEqual([0, 1, 2, EMPTY_TILE]);
  expect([...base.tiles.slice(59, 64)]).toEqual([EMPTY_TILE, 4095, 4095, 4095, 989]);
  expect(roof.tiles[layerIndex(10, 63)]).toBe(64);
  expect([base.name, roof.name]).toEqual([null, 'Roof tiles']);
  expect(level.links).toEqual([
    { dest: 'town-b1.nw', x: 63, y: 0, width: 1, height: 64, destx: '0', desty: 'playery' },
  ]);
  expect(level.signs).toEqual([{ x: 5, y: 6, text: 'Welcome!\r\n\r\nMind the gap.' }]);
  expect(level.chests).toEqual([{ x: 7, y: 8, item: 'bombs', signIndex: 2 }]);
  expect(level.baddies).toEqual([{ x: 9, y: 10, type: 3, dialog: ['Hello', '', 'Bye'] }]);
  expect(level.npcs).toEqual([
    { image: '', x: 11, y: 12, script: 'if (created) {\r\n  message Hi;\r\n}' },
    { image: 'door.png', x: -3, y: 14, script: 'setshape 1,32,32;' },
  ]);
});

it('writes back exactly what it read', () => {
  expect(serializeNw(parseNw(SAMPLE))).toBe(SAMPLE);
});

it('splits a row at empty cells instead of writing them', () => {
  const level = createEmptyLevel();
  level.layers[0].tiles.set([1, 2, EMPTY_TILE, 3], layerIndex(0, 2));
  const boards = serializeNw(level)
    .split('\n')
    .filter((line) => line.startsWith('BOARD'));
  expect(boards).toEqual(['BOARD 0 2 2 0 ABAC', 'BOARD 3 2 1 0 AD']);
});

it('creates the layers below the first one that is used', () => {
  const level = parseNw('GLEVNW01\nBOARD 0 0 1 2 AA\n');
  expect(level.layers).toHaveLength(3);
});

it('leaves out NPCs that were moved far outside the level', () => {
  const level = createEmptyLevel();
  level.npcs.push({ image: '', x: -1000, y: 0, script: '' });
  expect(serializeNw(level)).toBe('GLEVNW01\n');
});

it('opens a blank file as a new level but refuses other formats', () => {
  expect(parseNw('')).toEqual(createEmptyLevel());
  expect(() => parseNw('GR-V1.03\u0000\u0001')).toThrow('Not a GLEVNW01 level file');
});

it('transfers Latin-1 text unchanged and rejects other characters', () => {
  const level = createEmptyLevel();
  level.signs.push({ x: 0, y: 0, text: 'Café §' });
  expect(decodeLevel(encodeLevel(level))).toEqual(level);

  level.signs[0].text = 'Don’t';
  expect(() => encodeLevel(level)).toThrow('cannot store the character "’"');
});
