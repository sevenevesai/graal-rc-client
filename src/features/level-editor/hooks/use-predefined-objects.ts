import { useEffect, useState } from 'react';
import { invoke } from '../../../lib/ipc';
import {
  categoryFromFileName,
  parseObjectFile,
  type ObjectCategory,
} from '../level/predefined-objects';
import { joinPath } from '../level/cells';

const OBJECTS_FOLDER = 'tileobjects';

async function downloadCategories(): Promise<ObjectCategory[]> {
  const listing = await invoke('file-browser-list', { path: OBJECTS_FOLDER });
  // Most servers have no such folder. The presets tab is simply not shown then.
  if (!listing.success) return [];

  const categories: ObjectCategory[] = [];
  for (const { name: fileName } of listing.entries) {
    const name = categoryFromFileName(fileName);
    if (!name) continue;
    const path = joinPath(OBJECTS_FOLDER, fileName);
    const result = await invoke('file-browser-download', { path, silent: true });
    if (!result.success) {
      console.warn(`Could not download ${path}: ${result.error}`);
      continue;
    }
    const objects = parseObjectFile(atob(result.data));
    if (objects.length > 0) categories.push({ name, objects });
  }
  return categories;
}

/** Tile objects that the server predefines, loaded once when the editor opens. */
export function usePredefinedObjects(): ObjectCategory[] {
  const [categories, setCategories] = useState<ObjectCategory[]>([]);

  useEffect(() => {
    let isCurrent = true;
    downloadCategories()
      .then((loaded) => {
        if (isCurrent) setCategories(loaded);
      })
      .catch((error: unknown) => console.warn('Could not load predefined tile objects:', error));
    return () => {
      isCurrent = false;
    };
  }, []);

  return categories;
}
