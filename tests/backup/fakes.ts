import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import path from 'node:path';
import type { NCClient } from '../../electron/protocol/client/nc-client';
import type { FileEntry, RCClient } from '../../electron/protocol/client/rc-client';
import { session, type Connection } from '../../electron/session/state';

/** Open a session backed by fake clients that implement only what a test needs. */
export function openFakeSession(rc: object, nc: object | null = null): Connection {
  const connection: Connection = {
    server: { name: 'My Server' } as Connection['server'],
    rc: { isConnected: () => true, ...rc } as unknown as RCClient,
    nc: nc as unknown as NCClient | null,
    connectionId: 1,
    account: 'player1',
  };
  session.current = connection;
  return connection;
}

/** An RC server holding `files`, given as path to content. */
export function fakeFileServer(files: Record<string, string>) {
  const listed: string[] = [];
  const downloaded: string[] = [];
  let directory = '';
  return {
    listed,
    downloaded,
    getAccountFolderRightRules: async () => null,
    getFolderRights: () => ['levels/'],
    getPendingDownloadCount: () => 0,
    getPendingDownloadPaths: () => [],
    hasLargeFileInProgress: () => false,
    hasLargeUploadInProgress: () => false,
    getCurrentDirectory: () => directory,
    async listDirectory(folder: string) {
      listed.push(folder);
      directory = `${folder.replace(/\/$/, '')}/`;
      return { path: folder, entries: entriesOf(files, folder.replace(/\/$/, '')) };
    },
    async downloadFile(file: string) {
      downloaded.push(file);
      return Buffer.from(files[file]);
    },
  };
}

function entriesOf(files: Record<string, string>, folder: string): FileEntry[] {
  const entries = new Map<string, FileEntry>();
  for (const [file, content] of Object.entries(files)) {
    if (!file.startsWith(`${folder}/`)) continue;
    const [name, ...rest] = file.slice(folder.length + 1).split('/');
    const isDirectory = rest.length > 0;
    const size = isDirectory ? 0 : content.length;
    entries.set(name, { name, isDirectory, size, permissions: 'rw', modTime: 0 });
  }
  return [...entries.values()];
}

export async function temporaryFolder(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), 'graal-rc-test-'));
}
