import { useEffect, useState } from 'react';
import { invoke, onEvent } from '../../lib/ipc';
import { bytesToBase64 } from './file-content';
import { countLabel } from '../../lib/format';
import { joinLocalPath, joinServerPath } from './paths';
import type { BrowserContext, LocalEntry } from './types';
import type { LocalBrowser } from './use-local-browser';
import type { ServerBrowser } from './use-server-browser';

/** The server renames an upload from its temporary name shortly after confirming it. */
const UPLOAD_SETTLE_MS = 1_000;
const HIDE_PROGRESS_DELAY_MS = 500;

export interface UploadProgress {
  current: number;
  total: number;
  fileName: string;
}

interface TransferOptions {
  server: ServerBrowser;
  local: LocalBrowser;
  showPane: (context: BrowserContext) => void;
  log: (message: string) => void;
  onError: (message: string) => void;
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Copying files between the server, the local panes and the desktop. */
export function useTransfers({ server, local, showPane, log, onError }: TransferOptions) {
  const [progress, setProgress] = useState<UploadProgress | null>(null);

  useEffect(
    () =>
      onEvent('file-browser-upload-progress', (update) => setProgress((prev) => prev && update)),
    [],
  );

  const copyToLocal = async (names: string[], sourceFolder: string, targetFolder: string) => {
    log(`Downloading ${countLabel(names.length, 'file')} to local...`);
    let saved = 0;
    for (const name of names) {
      const file = await invoke('file-browser-download', {
        path: joinServerPath(sourceFolder, name),
      });
      if (!file.success) {
        log(`  ✗ Download failed: ${name} — ${file.error}`);
        continue;
      }
      const written = await invoke('local-fs-write-file', {
        path: joinLocalPath(targetFolder, name),
        data: file.data,
      });
      if (written.success) saved++;
      log(written.success ? `  ✓ Saved ${name}` : `  ✗ Write failed: ${name} — ${written.error}`);
    }
    log(`Download complete: ${saved}/${names.length} files`);
    if (await local.listing.load(targetFolder)) showPane('local');
  };

  const copyToServer = async (entries: LocalEntry[], targetFolder: string) => {
    log(`Uploading ${countLabel(entries.length, 'file')} to server...`);
    const files: Array<{ name: string; data: string }> = [];
    for (const { name, absPath } of entries) {
      const file = await invoke('local-fs-read-file', { path: absPath });
      if (file.success) files.push({ name, data: file.data });
      else log(`  ✗ Read failed: ${name} — ${file.error}`);
    }
    if (files.length > 0) {
      const result = await invoke('file-browser-upload-batch', { targetFolder, files });
      log(
        result.success
          ? `Upload complete: ${result.results.uploaded}/${entries.length} files`
          : `Upload failed: ${result.error}`,
      );
    }
    showPane('server');
    await server.open(targetFolder, { keepScroll: targetFolder === server.listing.folder });
  };

  /** Upload files dropped from the desktop into the open server folder. */
  const uploadDropped = async (dropped: File[]) => {
    if (dropped.length === 0) return;
    const targetFolder = server.listing.folder;
    setProgress({ current: 0, total: dropped.length, fileName: 'Reading files...' });

    const files: Array<{ name: string; data: string }> = [];
    for (const file of dropped) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        files.push({ name: file.name, data: bytesToBase64(bytes) });
      } catch (error) {
        // A dropped folder arrives as a file that cannot be read.
        log(`✗ Could not read ${file.name}: ${error}`);
      }
    }

    if (files.length > 0) {
      const result = await invoke('file-browser-upload-batch', { targetFolder, files });
      if (!result.success) onError(result.error);
    }
    setTimeout(() => setProgress(null), HIDE_PROGRESS_DELAY_MS);
    await delay(UPLOAD_SETTLE_MS);
    await server.listing.refresh(targetFolder);
  };

  return { progress, copyToLocal, copyToServer, uploadDropped };
}
