import { describe, expect, it } from 'vitest';
import {
  comparablePath,
  folderPath,
  isRequestedFile,
  refusedPath,
  splitFilePath,
} from '../../electron/protocol/client/file-paths';
import {
  parseFolderListing,
  parseRightsFolders,
} from '../../electron/protocol/client/folder-listing';
import { PacketWriter } from '../../electron/protocol/util/packet-writer';

const MODIFIED = 1_700_000_000;

function listing(path: string, files: Record<string, number>): Buffer {
  const packet = new PacketWriter();
  packet.writeLength8String(path);
  for (const [name, size] of Object.entries(files)) {
    const entry = new PacketWriter();
    entry.writeLength8String(name);
    entry.writeLength8String('rw');
    entry.writeInt40(size);
    entry.writeInt40(MODIFIED);
    packet.writeString(' ');
    packet.writeInt8(entry.getBytes().length);
    packet.writeBytes(entry.getBytes());
  }
  return packet.getBytes();
}

describe('parseRightsFolders', () => {
  it('lists each folder once, in first-seen order', () => {
    const text = '"rw levels/a/*.nw","r levels/b/*","r levels/a/*.png","r weapons/*","r *.txt"';
    expect(parseRightsFolders(Buffer.from(text))).toEqual(['levels/a', 'levels/b', 'weapons']);
  });

  it('decodes characters that arrive as tokens', () => {
    expect(parseRightsFolders(Buffer.from('\xadrw levels\xaf\xb0\xad', 'latin1'))).toEqual([
      'levels',
    ]);
  });
});

it('drops names that would lead out of the folder they are saved in', () => {
  const rights = '"rw ../up/*","rw levels/../../up/*","rw levels//a/*","rw levels/*"';
  expect(parseRightsFolders(Buffer.from(rights))).toEqual(['levels']);

  const files = { '..': 1, '../x.txt': 1, 'a\\..\\x.txt': 1, 'x..y.txt': 1 };
  const { entries } = parseFolderListing(listing('levels/', files), []);
  expect(entries.map((entry) => entry.name)).toEqual(['x..y.txt']);
});

describe('parseFolderListing', () => {
  const folders = ['levels', 'levels/a/deep', 'levels/b', 'images/tiles'];

  it('combines subfolders from the rights with files from the packet', () => {
    const { path, entries } = parseFolderListing(listing('levels/', { 'x.nw': 2048 }), folders);
    expect(path).toBe('levels/');
    expect(entries).toEqual([
      { name: 'a', isDirectory: true, permissions: '', size: 0, modTime: 0 },
      { name: 'b', isDirectory: true, permissions: '', size: 0, modTime: 0 },
      { name: 'x.nw', isDirectory: false, permissions: 'rw', size: 2048, modTime: MODIFIED },
    ]);
  });

  it('shows the top folders for the root', () => {
    const { entries } = parseFolderListing(listing('', {}), folders);
    expect(entries.map((entry) => entry.name)).toEqual(['levels', 'images']);
  });

  it('keeps the complete files of a listing that was cut short', () => {
    const packet = listing('levels/', { 'x.nw': 1, 'y.nw': 2 });
    const { entries } = parseFolderListing(packet.subarray(0, packet.length - 8), []);
    expect(entries[0]).toMatchObject({ name: 'x.nw', size: 1, modTime: MODIFIED });
  });
});

describe('file paths', () => {
  it('normalises paths for comparison and for requests', () => {
    expect(comparablePath('\\Levels\\Town.NW/')).toBe('levels/town.nw');
    expect(folderPath('/levels//a')).toBe('levels/a/');
    expect(folderPath('/')).toBe('');
    expect(splitFilePath('a/b/c.nw')).toEqual({ folder: 'a/b', name: 'c.nw' });
    expect(splitFilePath('c.nw')).toEqual({ folder: '', name: 'c.nw' });
  });

  it('recognises a requested file by full path, part of it, or name', () => {
    expect(isRequestedFile('levels/a/x.png', 'levels/a/X.png')).toBe(true);
    expect(isRequestedFile('levels/a/x.png', 'x.png')).toBe(true);
    expect(isRequestedFile('x.png', 'levels/a/x.png')).toBe(true);
    expect(isRequestedFile('levels/a/x.png', 'levels/b/x.png')).toBe(false);
    expect(isRequestedFile('levels/big-x.png', 'x.png')).toBe(false);
    expect(isRequestedFile('x.png', 'levels/big-x.png')).toBe(false);
  });

  it('finds the path in a refusal', () => {
    expect(refusedPath('No read rights for levels/a/ ')).toBe('levels/a/');
    expect(refusedPath('File does not exist: my file.png')).toBe('my file.png');
    expect(refusedPath('player1 uploaded x.png')).toBeNull();
  });
});
