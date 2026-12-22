import { useEffect, useState } from 'react';
import type { ImageCache } from '../render/image-cache';
import { loadBaseTileset, type BaseTileset } from '../tileset/load-base-tileset';
import { primaryTilesets, type PrimaryTileset } from '../tileset/primary-tileset';
import { usePerServerValue } from './use-per-server-value';

/** The tileset that tile definitions are drawn onto. `base` is null while it loads. */
export function useBaseTileset(
  serverName: string,
  images: ImageCache,
): {
  base: BaseTileset | null;
  primary: PrimaryTileset | null;
  setPrimary: (primary: PrimaryTileset | null) => void;
} {
  const [base, setBase] = useState<BaseTileset | null>(null);
  const [primary, setPrimary] = usePerServerValue(primaryTilesets, serverName);

  useEffect(() => {
    let isCurrent = true;
    setBase(null);
    void loadBaseTileset(primary, images).then((loaded) => {
      if (isCurrent) setBase(loaded);
    });
    return () => {
      isCurrent = false;
    };
  }, [serverName, primary, images]);

  return { base, primary, setPrimary };
}
