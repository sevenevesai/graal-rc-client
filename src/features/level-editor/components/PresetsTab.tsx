import { memo, useMemo, useState } from 'react';
import type { Brush } from '../level/brush';
import type { ObjectCategory, PredefinedObject } from '../level/predefined-objects';
import { tileSourceX, tileSourceY } from '../level/tile-codec';
import { TILE_PX } from '../level/types';
import { Icon } from './Icon';

const THUMBNAIL_PX = 64;

interface PresetsTabProps {
  categories: ObjectCategory[];
  tileset: CanvasImageSource | null;
  onPick: (brush: Brush) => void;
}

/** Tile objects that the server predefines, as brushes. */
export const PresetsTab = memo(function PresetsTab(props: PresetsTabProps) {
  const { categories, tileset, onPick } = props;
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());

  const toggle = (name: string) => {
    const next = new Set(expanded);
    if (!next.delete(name)) next.add(name);
    setExpanded(next);
  };

  return (
    <div className="flex-1 overflow-auto bg-slate-950 text-sm">
      {categories.map(({ name, objects }) => (
        <div key={name}>
          <button
            onClick={() => toggle(name)}
            className="w-full px-2 py-1.5 text-left text-xs text-slate-400 bg-slate-900/60 border-b border-slate-800 flex items-center gap-1 hover:bg-slate-800/50"
          >
            <Icon name={expanded.has(name) ? 'expand_more' : 'chevron_right'} className="text-sm" />
            {name} ({objects.length})
          </button>
          {expanded.has(name) && (
            <div className="flex flex-wrap gap-1 p-1.5">
              {objects.map((object, index) => (
                <PresetButton key={index} object={object} tileset={tileset} onPick={onPick} />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
});

interface PresetButtonProps {
  object: PredefinedObject;
  tileset: CanvasImageSource | null;
  onPick: (brush: Brush) => void;
}

function PresetButton({ object, tileset, onPick }: PresetButtonProps) {
  const thumbnail = useMemo(() => tileset && renderThumbnail(object, tileset), [object, tileset]);
  return (
    <button
      onClick={() => onPick(object)}
      title={`${object.name} (${object.width}×${object.height})`}
      className="w-[68px] h-[68px] bg-slate-800 rounded border border-slate-700 hover:border-emerald-500 p-0.5 flex items-center justify-center"
    >
      {thumbnail && (
        <img
          src={thumbnail}
          alt={object.name}
          className="max-w-16 max-h-16"
          style={{ imageRendering: 'pixelated' }}
        />
      )}
    </button>
  );
}

function renderThumbnail({ width, height, tiles }: Brush, tileset: CanvasImageSource): string {
  const tileSize = Math.min(TILE_PX, THUMBNAIL_PX / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * tileSize);
  canvas.height = Math.round(height * tileSize);
  const context = canvas.getContext('2d');
  if (!context) return '';
  context.imageSmoothingEnabled = false;
  tiles.forEach((tile, index) => {
    if (tile < 0) return;
    context.drawImage(
      tileset,
      tileSourceX(tile),
      tileSourceY(tile),
      TILE_PX,
      TILE_PX,
      (index % width) * tileSize,
      Math.floor(index / width) * tileSize,
      tileSize,
      tileSize,
    );
  });
  return canvas.toDataURL();
}
