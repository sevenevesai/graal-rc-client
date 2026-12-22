import { expect, it } from 'vitest';
import {
  brushFromLayer,
  brushFromTileset,
  flipBrush,
  floodFill,
  isNoOpFill,
  singleTileBrush,
} from '../../src/features/level-editor/level/brush';
import { createCell } from '../../src/features/level-editor/level/cells';
import { EditHistory } from '../../src/features/level-editor/level/edit-history';
import { layerIndex } from '../../src/features/level-editor/level/tile-codec';
import { createEmptyLayer, createEmptyLevel } from '../../src/features/level-editor/level/types';

it('copies tiles the same way whichever corner the drag started in', () => {
  const { tiles } = createEmptyLayer();
  tiles.set([1, 2], layerIndex(4, 5));
  tiles.set([3, 4], layerIndex(4, 6));
  const expected = { width: 2, height: 2, tiles: Int16Array.of(1, 2, 3, 4) };
  expect(brushFromLayer(tiles, { x0: 4, y0: 5, x1: 5, y1: 6 })).toEqual(expected);
  expect(brushFromLayer(tiles, { x0: 5, y0: 6, x1: 4, y1: 5 })).toEqual(expected);
});

it('takes the tile indices shown in the tileset', () => {
  const brush = brushFromTileset({ x0: 15, y0: 1, x1: 16, y1: 1 });
  expect([...brush.tiles]).toEqual([31, 528]);
});

it('flips a brush', () => {
  const brush = { width: 2, height: 2, tiles: Int16Array.of(1, 2, 3, 4) };
  expect([...flipBrush(brush, 'horizontal').tiles]).toEqual([2, 1, 4, 3]);
  expect([...flipBrush(brush, 'vertical').tiles]).toEqual([3, 4, 1, 2]);
});

it('fills a whole layer', () => {
  const { tiles } = createEmptyLayer();
  floodFill(tiles, 0, singleTileBrush(7), () => {});
  expect(tiles.every((tile) => tile === 7)).toBe(true);
});

it('fills only connected tiles and reports each once', () => {
  const { tiles } = createEmptyLayer();
  for (let y = 0; y < 64; y++) tiles[layerIndex(2, y)] = 9;
  const changed = new Set<string>();
  floodFill(tiles, layerIndex(0, 0), singleTileBrush(7), (x, y) => changed.add(`${x},${y}`));
  expect(changed.size).toBe(2 * 64);
  expect([...tiles.slice(0, 4)]).toEqual([7, 7, 9, -1]);
});

it('repeats a larger brush, even one that contains the replaced tile', () => {
  const { tiles } = createEmptyLayer();
  floodFill(tiles, 0, { width: 2, height: 1, tiles: Int16Array.of(-1, 5) }, () => {});
  expect([...tiles.slice(0, 4)]).toEqual([-1, 5, -1, 5]);
  expect([...tiles.slice(60)].filter((tile) => tile === 5)).toHaveLength(tiles.length / 2 - 30);
});

it('recognises fills that change nothing', () => {
  const { tiles } = createEmptyLayer();
  expect(isNoOpFill(tiles, 0, singleTileBrush(-1))).toBe(true);
  expect(isNoOpFill(tiles, 0, singleTileBrush(1))).toBe(false);
});

it('undoes and redoes edits per cell', () => {
  const cell = createCell('levels/a.nw', { gridX: 0, gridY: 0 }, createEmptyLevel());
  const cells = new Map([[cell.key, cell]]);
  const [layer] = cell.level.layers;
  const history = new EditHistory();

  history.record(cell, 0);
  layer.tiles[0] = 5;
  expect(history.undo(cells)).toEqual({ cell, layer: 0 });
  expect(layer.tiles[0]).toBe(-1);
  expect([history.canUndo, history.canRedo]).toEqual([false, true]);

  history.redo(cells);
  expect(layer.tiles[0]).toBe(5);

  history.record(cell, 0);
  expect(history.canRedo).toBe(false);
  expect(history.undo(new Map())).toBeNull();
});
