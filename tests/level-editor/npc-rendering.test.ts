import { expect, it } from 'vitest';
import {
  duplicateEntity,
  moveEntity,
  removeEntity,
} from '../../src/features/level-editor/level/entities';
import { parseNpcScriptHints } from '../../src/features/level-editor/level/npc-script-hints';
import { createEmptyLevel } from '../../src/features/level-editor/level/types';
import { Camera } from '../../src/features/level-editor/render/camera';
import { findEntityAt } from '../../src/features/level-editor/render/entity-geometry';
import { createPlaceholderPixels } from '../../src/features/level-editor/tileset/placeholder-tileset';
import { tileSourceX, tileSourceY } from '../../src/features/level-editor/level/tile-codec';

it.each([
  'setimgpart tree.png 16 32 48 64;',
  'setimgpart tree.png,16,32,48,64;',
  'if (created) {setimgpart("tree.png", 16, 32, 48, 64);}',
])('reads the image part from %s', (script) => {
  expect(parseNpcScriptHints(script)).toEqual({
    image: 'tree.png',
    imagePart: { x: 16, y: 32, width: 48, height: 64 },
  });
});

it('reads image, shape and zoom, and ignores what is computed or commented on', () => {
  expect(
    parseNpcScriptHints('setimg "door.png";\r\nsetshape 1,32,48;\r\nthis.zoom = 0.5;'),
  ).toEqual({ image: 'door.png', shape: { width: 32, height: 48 }, zoom: 0.5 });
  expect(parseNpcScriptHints('setshape 1, 16*2, 16*2;\nresetimg door.png;')).toEqual({});
});

it('finds the front-most visible entity', () => {
  const level = createEmptyLevel();
  level.links.push({ dest: 'a.nw', x: 0, y: 0, width: 8, height: 8, destx: '0', desty: '0' });
  level.npcs.push({ image: '', x: 1, y: 2, script: '' }, { image: '', x: 1, y: 1, script: '' });
  const all = { links: true, others: true };

  expect(findEntityAt(level, 40, 40, all, new Map())).toEqual({ kind: 'npc', index: 0 });
  expect(findEntityAt(level, 20, 20, all, new Map())).toEqual({ kind: 'npc', index: 1 });
  expect(findEntityAt(level, 5, 5, all, new Map())).toEqual({ kind: 'link', index: 0 });
  expect(findEntityAt(level, 300, 5, all, new Map())).toBeNull();
  const onlyLinks = { links: true, others: false };
  expect(findEntityAt(level, 40, 40, onlyLinks, new Map())).toEqual({ kind: 'link', index: 0 });
});

it('duplicates an entity without sharing its data', () => {
  const level = createEmptyLevel();
  level.baddies.push({ x: 1, y: 2, type: 3, dialog: ['Hi'] });
  const copy = duplicateEntity(level, { kind: 'baddy', index: 0 });
  moveEntity(level, copy, 8, 9);
  level.baddies[copy.index].dialog.push('Bye');
  expect(level.baddies).toEqual([
    { x: 1, y: 2, type: 3, dialog: ['Hi'] },
    { x: 8, y: 9, type: 3, dialog: ['Hi', 'Bye'] },
  ]);
  removeEntity(level, copy);
  expect(level.baddies).toHaveLength(1);
});

it('keeps the point under the cursor in place while zooming', () => {
  const camera = new Camera();
  const cursor = { x: 300, y: 200 };
  const before = camera.toWorld(cursor);
  camera.zoomAround(cursor, 2);
  expect(camera.toWorld(cursor)).toEqual(before);
});

it('knows which grid positions are visible', () => {
  const camera = new Camera();
  expect(camera.visibleGrid({ width: 1000, height: 1100 })).toEqual({
    left: -1,
    top: -1,
    right: 0,
    bottom: 1,
  });
});

it('gives every tile of the placeholder tileset its own look', () => {
  const pixels = createPlaceholderPixels();
  const tileImage = (tile: number) => {
    let image = '';
    for (let y = 0; y < 16; y++) {
      const start = ((tileSourceY(tile) + y) * 2048 + tileSourceX(tile)) * 4;
      image += pixels.slice(start, start + 16 * 4).join();
    }
    return image;
  };
  const looks = new Set(Array.from({ length: 4096 }, (_, tile) => tileImage(tile)));
  expect(looks.size).toBe(4096);
});
