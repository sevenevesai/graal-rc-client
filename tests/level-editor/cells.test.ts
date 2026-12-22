import { expect, it, vi } from 'vitest';
import {
  createCell,
  editableCellAt,
  forEachCoveredCell,
  inReadingOrder,
  levelFolder,
  worldTileToCell,
  type CellMap,
} from '../../src/features/level-editor/level/cells';
import { createEmptyLevel } from '../../src/features/level-editor/level/types';

function mapOf(...cells: [name: string, gridX: number, gridY: number, error?: string][]): CellMap {
  return new Map(
    cells.map(([name, gridX, gridY, error]) => {
      const cell = createCell(`levels/${name}`, { gridX, gridY }, createEmptyLevel(), error);
      return [cell.key, cell];
    }),
  );
}

it.each([
  { x: 0, y: 0, cell: { gridX: 0, gridY: 0, tileX: 0, tileY: 0 } },
  { x: 63, y: 64, cell: { gridX: 0, gridY: 1, tileX: 63, tileY: 0 } },
  { x: -1, y: -64, cell: { gridX: -1, gridY: -1, tileX: 63, tileY: 0 } },
  { x: -65, y: 130, cell: { gridX: -2, gridY: 2, tileX: 63, tileY: 2 } },
])('maps world tile $x,$y to a cell', ({ x, y, cell }) => {
  expect(worldTileToCell(x, y)).toEqual(cell);
});

it('does not offer cells that failed to load for editing', () => {
  const cells = mapOf(['a.nw', 0, 0], ['b.nw', 1, 0, 'File does not exist']);
  expect(editableCellAt(cells, 5, 6)).toMatchObject({ tileX: 5, tileY: 6 });
  expect(editableCellAt(cells, 70, 6)).toBeNull();
  expect(editableCellAt(cells, -1, 6)).toBeNull();
});

it('splits an area across the cells it covers', () => {
  const cells = mapOf(['a.nw', 0, 0], ['b.nw', 1, 0], ['c.nw', 0, 1]);
  const visit = vi.fn();
  forEachCoveredCell(cells, { x: 62, y: 10, width: 5, height: 2 }, visit);
  expect(visit.mock.calls.map(([cell, covered]) => [cell.key, covered])).toEqual([
    ['a.nw', { left: 62, top: 10, right: 64, bottom: 12, areaX: 62, areaY: 10 }],
    ['b.nw', { left: 0, top: 10, right: 3, bottom: 12, areaX: -2, areaY: 10 }],
  ]);
});

it('lists cells row by row', () => {
  const cells = mapOf(['d.nw', 0, 1], ['b.nw', 0, 0], ['a.nw', -1, 0]);
  expect(inReadingOrder(cells.values()).map((cell) => cell.key)).toEqual(['a.nw', 'b.nw', 'd.nw']);
});

it('looks for the neighbours of a bare file name in the levels folder', () => {
  expect(levelFolder('town.nw')).toBe('levels');
  expect(levelFolder('levels/maps/town.nw')).toBe('levels/maps');
});
