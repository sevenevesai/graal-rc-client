import { useState } from 'react';
import { Icon } from '../components/Icon';
import { ServerFileDialog } from '../components/ServerFileDialog';
import { isImageFile } from '../render/image-data';
import type { PrimaryTileset } from '../tileset/primary-tileset';
import type { LibraryImage } from '../tileset/tile-def-overlay';
import type { useImageLibrary } from './use-image-library';
import { WorldsTilesDialog } from './WorldsTilesDialog';

interface ImageLibraryProps {
  library: ReturnType<typeof useImageLibrary>;
  serverName: string;
  selectedImage: string | null;
  onSelect: (name: string | null) => void;
  /** The image used as base tileset on this server. */
  primary: PrimaryTileset | null;
  onPrimaryChange: (primary: PrimaryTileset | null) => void;
}

const SOURCE_BUTTON =
  'flex-1 px-1 py-1 text-[11px] flex items-center justify-center gap-1 rounded border';

export function ImageLibrary(props: ImageLibraryProps) {
  const { library, serverName, selectedImage, onSelect, primary, onPrimaryChange } = props;
  const [openDialog, setOpenDialog] = useState<'worlds' | 'server' | null>(null);
  const closeDialog = () => setOpenDialog(null);

  return (
    <>
      <div className="px-2 py-1.5 border-b border-slate-800 space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-slate-400 font-medium">Image Library</span>
          {primary && (
            <span
              className="text-[10px] text-amber-400 truncate"
              title={`Primary tileset for ${serverName || 'this server'}: ${primary.name}`}
            >
              ★ {primary.name}
            </span>
          )}
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => setOpenDialog('worlds')}
            className={`${SOURCE_BUTTON} border-emerald-800/60 text-emerald-300 hover:bg-emerald-900/30`}
            title="Pick a tileset from the Worlds-client tiles folder"
          >
            <Icon name="public" className="text-sm" />
            Worlds
          </button>
          <button
            onClick={() => setOpenDialog('server')}
            className={`${SOURCE_BUTTON} border-sky-800/60 text-sky-300 hover:bg-sky-900/30`}
            title="Browse server for images"
          >
            <Icon name="cloud" className="text-sm" />
            Server
          </button>
          <button
            onClick={() => void library.addFromDisk()}
            className={`${SOURCE_BUTTON} border-violet-800/60 text-violet-300 hover:bg-violet-900/30`}
            title="Load image from local disk"
          >
            <Icon name="folder_open" className="text-sm" />
            Disk
          </button>
        </div>
        {library.error && <div className="text-[10px] text-red-400">{library.error}</div>}
      </div>

      {library.library.length === 0 ? (
        <div className="px-3 py-3 text-xs text-slate-600 italic">
          No images in library. Add from server or disk above.
        </div>
      ) : (
        <div className="flex flex-wrap gap-1 px-2 py-1.5 max-h-32 overflow-auto border-b border-slate-800">
          {library.library.map((image) => {
            const isPrimary = image.name === primary?.name;
            const isSelected = image.name === selectedImage;
            return (
              <Thumbnail
                key={image.name}
                image={image}
                isSelected={isSelected}
                isPrimary={isPrimary}
                serverName={serverName}
                onSelect={() => onSelect(isSelected ? null : image.name)}
                onTogglePrimary={() =>
                  onPrimaryChange(isPrimary ? null : { name: image.name, dataUrl: image.dataUrl })
                }
                onRemove={() => {
                  library.remove(image.name);
                  if (isSelected) onSelect(null);
                }}
              />
            );
          })}
        </div>
      )}

      {openDialog === 'worlds' && (
        <WorldsTilesDialog
          serverName={serverName}
          onPick={(fullPath) => {
            closeDialog();
            void library.addFromPath(fullPath);
          }}
          onClose={closeDialog}
        />
      )}
      {openDialog === 'server' && (
        <ServerFileDialog
          title="Browse server images"
          icon="image_search"
          fileIcon="image"
          initialFolder=""
          accepts={isImageFile}
          onPick={(path) => {
            closeDialog();
            void library.addFromServer(path);
          }}
          onClose={closeDialog}
        />
      )}
    </>
  );
}

interface ThumbnailProps {
  image: LibraryImage;
  isSelected: boolean;
  isPrimary: boolean;
  serverName: string;
  onSelect: () => void;
  onTogglePrimary: () => void;
  onRemove: () => void;
}

function primaryHint(serverName: string, isPrimary: boolean): string {
  if (!serverName) return 'Connect to a server to set a primary tileset';
  return `${isPrimary ? 'Clear' : 'Set as'} primary tileset for ${serverName}`;
}

function Thumbnail(props: ThumbnailProps) {
  const { image, isSelected, isPrimary, serverName, onSelect, onTogglePrimary, onRemove } = props;
  const border = isSelected
    ? 'border-emerald-500 bg-emerald-600/10'
    : isPrimary
      ? 'border-amber-500/70 bg-amber-600/5'
      : 'border-slate-700 hover:border-slate-500';
  return (
    <div
      onClick={onSelect}
      className={`relative group cursor-pointer rounded border p-0.5 ${border}`}
      title={`${image.name} (${image.width}×${image.height})${isPrimary ? ' — primary tileset' : ''}`}
    >
      <img
        src={image.dataUrl}
        alt={image.name}
        className="h-10 max-w-[80px] object-contain"
        style={{ imageRendering: 'pixelated' }}
      />
      <button
        onClick={(event) => {
          event.stopPropagation();
          onTogglePrimary();
        }}
        disabled={!serverName}
        className={`absolute -top-1 -left-1 w-4 h-4 rounded-full text-[10px] leading-none flex items-center justify-center transition-opacity ${
          isPrimary
            ? 'bg-amber-500 text-slate-900'
            : 'bg-slate-700 text-slate-300 opacity-0 group-hover:opacity-100 disabled:opacity-0'
        }`}
        title={primaryHint(serverName, isPrimary)}
      >
        ★
      </button>
      <button
        onClick={(event) => {
          event.stopPropagation();
          onRemove();
        }}
        className="absolute -top-1 -right-1 w-4 h-4 bg-red-600 text-white rounded-full text-[9px] leading-none flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        title="Remove from library"
      >
        ✕
      </button>
      <div className="text-[9px] text-slate-500 truncate text-center mt-0.5 max-w-[80px]">
        {image.name}
      </div>
    </div>
  );
}
