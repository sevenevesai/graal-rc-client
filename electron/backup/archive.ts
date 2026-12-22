import AdmZip from 'adm-zip';
import * as fs from 'node:fs';

export interface ArchiveFile {
  /** Path inside the archive, with forward slashes. */
  readonly path: string;
  /** Everything before the file name; empty for files at the top level. */
  readonly folder: string;
  readonly name: string;
  readonly size: number;
  read(): Buffer;
}

/** A problem with the chosen archive, shown to the user without the default "Error: " prefix. */
export class ArchiveError extends Error {
  override toString(): string {
    return this.message;
  }
}

export function openArchive(archivePath: string): ArchiveFile[] {
  if (!fs.existsSync(archivePath)) throw new ArchiveError('Archive file not found');
  let zip: AdmZip;
  try {
    zip = new AdmZip(archivePath);
  } catch (error) {
    throw new ArchiveError(`Failed to open archive: ${error}`);
  }
  return zip
    .getEntries()
    .filter((entry) => !entry.isDirectory)
    .map((entry) => {
      const path = entry.entryName.replace(/\\/g, '/');
      const nameStart = path.lastIndexOf('/') + 1;
      return {
        path,
        folder: path.slice(0, Math.max(0, nameStart - 1)),
        name: path.slice(nameStart),
        size: entry.header.size,
        read: () => entry.getData(),
      };
    });
}
