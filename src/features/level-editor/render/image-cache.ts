import { invoke } from '../../../lib/ipc';
import type { LevelImages } from './entity-geometry';
import { decodeImage, imageDataUrl } from './image-data';

/**
 * NPC sprites and tileset images by file name. They come from the user's own game install (see
 * `electron/services/local-image-cache.ts`), never from the server. A name that is not found is not
 * looked up again.
 */
export class ImageCache {
  private readonly loaded = new Map<string, HTMLImageElement>();
  private readonly requests = new Map<string, Promise<HTMLImageElement | null>>();

  get images(): LevelImages {
    return this.loaded;
  }

  load(name: string): Promise<HTMLImageElement | null> {
    let request = this.requests.get(name);
    if (!request) {
      request = this.find(name);
      this.requests.set(name, request);
    }
    return request;
  }

  /** Provide an image that the user picked, in place of the installed one. */
  register(name: string, image: HTMLImageElement): void {
    this.loaded.set(name, image);
    this.requests.set(name, Promise.resolve(image));
  }

  private async find(name: string): Promise<HTMLImageElement | null> {
    try {
      const result = await invoke('find-and-download-image', { imageName: name });
      const image = result.success ? await decodeImage(imageDataUrl(name, result.data)) : null;
      if (image && !this.loaded.has(name)) this.loaded.set(name, image);
      return image;
    } catch (error) {
      console.warn(`Could not load image ${name}:`, error);
      return null;
    }
  }
}
