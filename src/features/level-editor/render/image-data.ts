const MIME_TYPES: Readonly<Record<string, string>> = {
  png: 'image/png',
  gif: 'image/gif',
  bmp: 'image/bmp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

function mimeType(fileName: string): string | undefined {
  return MIME_TYPES[fileName.split('.').pop()?.toLowerCase() ?? ''];
}

export function isImageFile(fileName: string): boolean {
  return mimeType(fileName) !== undefined;
}

/** Scripts often name images without an extension. Those are PNG files. */
export function imageDataUrl(fileName: string, base64: string): string {
  return `data:${mimeType(fileName) ?? MIME_TYPES.png};base64,${base64}`;
}

/** The decoded image, or null when the data is not a readable image. */
export function decodeImage(source: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = source;
  });
}
