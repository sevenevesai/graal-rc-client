import { memo, useState } from 'react';
import { Icon } from '../components/Icon';
import type { PrimaryTileset } from '../tileset/primary-tileset';
import { TILE_DEF_TYPE } from '../tileset/tile-defs';
import type { OverlayEntry } from '../tileset/tile-def-overlay';
import type { WeaponTileDefsConfig } from '../tileset/weapon-tile-defs-config';
import { ImageLibrary } from './ImageLibrary';
import { OverlayCanvas } from './OverlayCanvas';
import { OverlayCode } from './OverlayCode';
import { OverlayList } from './OverlayList';
import { ScriptSection } from './ScriptSection';
import { useImageLibrary } from './use-image-library';

interface TileDefsPanelProps {
  /** File name of the focused level, or an empty string. */
  levelName: string;
  /** The focused level's composed tileset. */
  tileset: CanvasImageSource | null;
  serverName: string;
  isNcConnected: boolean;
  primary: PrimaryTileset | null;
  onPrimaryChange: (primary: PrimaryTileset | null) => void;
  script: WeaponTileDefsConfig | null;
  onScriptChange: (script: WeaponTileDefsConfig | null) => void;
  overlays: OverlayEntry[];
  onOverlaysChange: (update: (overlays: OverlayEntry[]) => OverlayEntry[]) => void;
  registerImage: (name: string, image: HTMLImageElement) => void;
}

/**
 * Where tilesets come from: the script that defines them on this server, a library of images, and
 * overlays placed by hand to try out new tile definitions.
 */
export const TileDefsPanel = memo(function TileDefsPanel(props: TileDefsPanelProps) {
  const { levelName, tileset, serverName, overlays, onOverlaysChange } = props;
  const library = useImageLibrary(props.registerImage);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const updateOverlay = (id: string, change: Partial<OverlayEntry>) =>
    onOverlaysChange((current) =>
      current.map((overlay) => (overlay.id === id ? { ...overlay, ...change } : overlay)),
    );

  const placeSelectedImage = () => {
    if (!selectedImage) return;
    const overlay: OverlayEntry = {
      id: crypto.randomUUID(),
      image: selectedImage,
      x: 0,
      y: 0,
      type: TILE_DEF_TYPE.TILEDEF2,
      prefix: levelName.replace(/\.nw$/i, ''),
    };
    onOverlaysChange((current) => [...current, overlay]);
    setSelectedId(overlay.id);
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 text-sm">
      {(props.isNcConnected || props.script) && (
        <ScriptSection
          key={serverName}
          script={props.script}
          onChange={props.onScriptChange}
          isNcConnected={props.isNcConnected}
        />
      )}
      <ImageLibrary
        library={library}
        serverName={serverName}
        selectedImage={selectedImage}
        onSelect={setSelectedImage}
        primary={props.primary}
        onPrimaryChange={props.onPrimaryChange}
      />
      <div className="px-2 py-1.5 border-b border-slate-800">
        <button
          onClick={placeSelectedImage}
          disabled={!selectedImage}
          className="w-full h-7 flex items-center justify-center gap-1 rounded border border-emerald-800/60 text-emerald-300 hover:bg-emerald-900/30 text-xs disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <Icon name="add" className="text-sm" />
          Place on Tileset
        </button>
      </div>
      <OverlayCanvas
        tileset={tileset}
        images={library.decoded}
        overlays={overlays}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onMove={(id, x, y) => updateOverlay(id, { x, y })}
      />
      <OverlayList
        overlays={overlays}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onChange={updateOverlay}
        onRemove={(id) => onOverlaysChange((current) => current.filter((o) => o.id !== id))}
      />
      <OverlayCode overlays={overlays} />
    </div>
  );
});
