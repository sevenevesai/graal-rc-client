import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '../../../lib/ipc';
import { errorText } from '../hooks/error-text';
import { fileName } from '../level/cells';
import type { LevelImages } from '../render/entity-geometry';
import { decodeImage, imageDataUrl } from '../render/image-data';
import { loadLibrary, saveLibrary, type LibraryImage } from '../tileset/tile-def-overlay';

/**
 * The images a user collected for placing on tilesets. `registerImage` makes each of them available
 * to tile definitions that name it.
 */
export function useImageLibrary(registerImage: (name: string, image: HTMLImageElement) => void) {
  const [library, setLibrary] = useState<LibraryImage[]>(loadLibrary);
  const [decoded, setDecoded] = useState<LevelImages>(new Map());
  const [error, setError] = useState<string | null>(null);
  const requested = useRef(new Set<string>());

  useEffect(() => saveLibrary(library), [library]);

  useEffect(() => {
    for (const { name, dataUrl } of library) {
      if (requested.current.has(name)) continue;
      requested.current.add(name);
      void decodeImage(dataUrl).then((image) => {
        if (!image) return;
        registerImage(name, image);
        setDecoded((current) => new Map(current).set(name, image));
      });
    }
  }, [library, registerImage]);

  /** Add an image unless the library already has one with that name. */
  const add = useCallback(async (name: string, base64: string, source: LibraryImage['source']) => {
    const dataUrl = imageDataUrl(name, base64);
    const image = await decodeImage(dataUrl);
    if (!image) throw new Error(`${name} is not a readable image`);
    const { naturalWidth: width, naturalHeight: height } = image;
    setLibrary((current) =>
      current.some((existing) => existing.name === name)
        ? current
        : [...current, { name, source, dataUrl, width, height, addedAt: Date.now() }],
    );
  }, []);

  const attempt = useCallback(async (addImage: () => Promise<void>) => {
    setError(null);
    try {
      await addImage();
    } catch (addError) {
      setError(errorText(addError));
    }
  }, []);

  const addFromServer = useCallback(
    (path: string) =>
      attempt(async () => {
        const result = await invoke('file-browser-download', { path });
        if (!result.success) throw new Error(result.error);
        const name = fileName(path);
        await add(name, result.data, { kind: 'server', name });
      }),
    [attempt, add],
  );

  const addFromDisk = useCallback(
    () =>
      attempt(async () => {
        const result = await invoke('select-image-file');
        if (result.success) {
          const { name, path, data } = result;
          await add(name, data, { kind: 'local', path, name });
        } else if ('error' in result) {
          throw new Error(result.error);
        }
      }),
    [attempt, add],
  );

  /** Add a file by its full path on this computer. */
  const addFromPath = useCallback(
    (fullPath: string) =>
      attempt(async () => {
        const result = await invoke('read-file-base64', { fullPath });
        if (!result.success) throw new Error(result.error);
        const { name, data } = result;
        await add(name, data, { kind: 'local', path: fullPath, name });
      }),
    [attempt, add],
  );

  const remove = useCallback((name: string) => {
    requested.current.delete(name);
    setLibrary((current) => current.filter((image) => image.name !== name));
  }, []);

  return { library, decoded, error, addFromServer, addFromDisk, addFromPath, remove };
}
