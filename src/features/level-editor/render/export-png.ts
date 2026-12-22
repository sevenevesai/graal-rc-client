import type { StitchedCell } from '../level/cells';
import { LEVEL_PX } from '../level/types';
import type { EntityVisibility, LevelImages } from './entity-geometry';
import { drawEntities, drawLayers } from './level-renderer';

/** Save the visible layers and entities of a level as an image file. */
export function exportCellAsPng(
  cell: StitchedCell,
  images: LevelImages,
  visibility: EntityVisibility,
): void {
  const canvas = document.createElement('canvas');
  canvas.width = LEVEL_PX;
  canvas.height = LEVEL_PX;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.imageSmoothingEnabled = false;

  const view = { x: 0, y: 0, zoom: 1 };
  drawLayers(context, cell, view);
  drawEntities(context, cell, view, { images, visibility, selection: null });

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${cell.key.replace(/\.nw$/i, '') || 'level'}.png`;
    link.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
}
