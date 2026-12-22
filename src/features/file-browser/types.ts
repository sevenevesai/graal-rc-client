/** The two file systems the panel shows side by side. */
export type BrowserContext = 'server' | 'local';

export interface FileEntry {
  name: string;
  isDirectory: boolean;
  size: number;
  /** Unix time in seconds, 0 when unknown. */
  modTime: number;
  /** Graal rights such as "rw". Only server listings have them. */
  permissions?: string;
}

export interface LocalEntry extends FileEntry {
  absPath: string;
  /** Set when the entry exists but could not be inspected, e.g. for lack of permission. */
  error?: string;
}
