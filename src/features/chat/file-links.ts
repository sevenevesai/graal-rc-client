/** Folders of the stock game files. `/finddef` lists them, but the file browser cannot open them. */
const STOCK_FOLDERS = ['imagemainfiles', 'levelmainfiles', 'soundmainfiles', 'mainfiles'];

/** Top-level server folders. `/find` leaves out `levels/`, so other paths are relative to that. */
const ROOT_FOLDERS = ['levels', 'logs', 'world', 'npcs', 'accounts', 'config'];

const firstSegment = (path: string) => path.split('/', 1)[0].toLowerCase();

export function isStockFile(path: string): boolean {
  return STOCK_FOLDERS.includes(firstSegment(path));
}

/** Split a path from chat into a folder the file browser can open and a file name. */
export function parseFilePath(path: string): { folder: string | null; fileName: string } {
  const separator = path.lastIndexOf('/');
  if (separator <= 0) return { folder: null, fileName: path };
  const folder = path.slice(0, separator);
  return {
    folder: ROOT_FOLDERS.includes(firstSegment(path)) ? folder : `levels/${folder}`,
    fileName: path.slice(separator + 1),
  };
}
