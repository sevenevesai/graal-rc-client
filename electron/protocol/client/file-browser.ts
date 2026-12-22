import { setTimeout as delay } from 'node:timers/promises';
import { log } from '../../logger';
import { RemoteControlPacket } from '../packets/remote-control-packet';
import { FileDownloads } from './file-downloads';
import { comparablePath, folderPath, refusedPath, splitFilePath } from './file-paths';
import { FileUploads } from './file-uploads';
import { type DirectoryListing, parseFolderListing, parseRightsFolders } from './folder-listing';
import type { PacketSender } from './packet-sender';
import { PendingRequests } from './pending-requests';

const LIST_TIMEOUT_MS = 10_000;
const DOWNLOAD_TIMEOUT_MS = 30_000;
const RIGHTS_WAIT_MS = 5000;
const RIGHTS_POLL_MS = 100;
/** Time for the server to change directory when it sends no listing to confirm it. */
const ENTER_FOLDER_DELAY_MS = 150;
/** A moved file is deleted only after the server has had time to store the copy. */
const STORE_DELAY_MS = 300;
const DELETE_DELAY_MS = 200;

/**
 * Remote files. The server keeps one current directory per login: a listing changes it, and
 * downloads and uploads resolve against it.
 */
export class FileBrowser {
  readonly downloads = new FileDownloads();
  readonly uploads: FileUploads;
  private readonly listings = new PendingRequests<DirectoryListing>();
  /** Folders the account has rights to. Empty until the server sends them. */
  private rightsFolders: string[] = [];
  private directory = '';

  constructor(private readonly sender: PacketSender) {
    this.uploads = new FileUploads(sender, (folder) => this.enterFolder(folder));
  }

  /** With a slash at the end, or empty for the root. */
  get currentDirectory(): string {
    return this.directory;
  }

  get folders(): string[] {
    return [...this.rightsFolders];
  }

  reset(): void {
    this.directory = '';
  }

  /** Resolves with what is known when the server does not answer in time. */
  async requestFolders(): Promise<string[]> {
    this.sender.send(RemoteControlPacket.OPENFOLDERS);
    const deadline = Date.now() + RIGHTS_WAIT_MS;
    do await delay(RIGHTS_POLL_MS);
    while (this.rightsFolders.length === 0 && Date.now() < deadline);
    return this.folders;
  }

  async list(path: string, timeoutMs = LIST_TIMEOUT_MS): Promise<DirectoryListing> {
    const folder = folderPath(path);
    this.sender.send(RemoteControlPacket.GETFOLDER, (packet) => packet.writeString(folder));
    return this.listings.add(folder, timeoutMs, `Directory listing timeout: ${folder}`);
  }

  async download(path: string, timeoutMs = DOWNLOAD_TIMEOUT_MS): Promise<Buffer> {
    this.sender.send(RemoteControlPacket.WANTFILE, (packet) => packet.writeString(path));
    return this.downloads.expect(path, timeoutMs);
  }

  delete(path: string): void {
    this.sender.send(RemoteControlPacket.DELETEFILE, (packet) => packet.writeString(path));
  }

  rename(oldPath: string, newPath: string): void {
    this.sender.send(RemoteControlPacket.RENAMEFILE, (packet) => {
      for (const path of [oldPath, newPath]) {
        packet.writeInt8(path.length);
        packet.writeString(path);
      }
    });
  }

  /**
   * Copies the file and deletes the original. The protocol has a packet for moving files, but its
   * payload is unknown and wrong guesses crash the server.
   */
  async move(oldPath: string, newPath: string): Promise<void> {
    const { folder: oldFolder } = splitFilePath(oldPath);
    const { folder: newFolder } = splitFilePath(newPath);
    try {
      await this.list(oldFolder);
      const content = await this.download(oldPath);

      await this.list(newFolder);
      await this.uploads.upload(newPath, content);
      await delay(STORE_DELAY_MS);

      await this.list(oldFolder);
      this.delete(oldPath);
      await delay(DELETE_DELAY_MS);
    } catch (error) {
      throw new Error(`Move failed: ${error}`, { cause: error });
    }
  }

  receiveFolders(payload: Buffer): void {
    this.rightsFolders = parseRightsFolders(payload);
  }

  receiveListing(payload: Buffer): void {
    const listing = parseFolderListing(payload, this.rightsFolders);
    const folder = folderPath(listing.path);
    const request = this.listings.find((requested) => requested === folder);
    if (!request) return;
    this.directory = request.key;
    request.resolve(listing);
  }

  /**
   * The server refuses a listing or download only with a log line, never with a reply. Without
   * this the request waits out its timeout and holds up everything queued behind it.
   */
  failRefusedFileRequest(message: string): void {
    const path = refusedPath(message);
    if (path === null) return;
    const error = new Error(message.trim());
    const refused = comparablePath(path);
    for (const request of this.listings.matching((folder) => comparablePath(folder) === refused)) {
      request.reject(error);
    }
    this.downloads.refusePath(path, this.directory, error);
  }

  /** Skips the listing when already there: for large folders it runs to hundreds of kilobytes. */
  private async enterFolder(folder: string): Promise<void> {
    const directory = folderPath(folder);
    if (this.directory === directory) return;
    try {
      await this.list(folder);
    } catch (error) {
      // An account that may write but not read gets no listing, yet can still upload.
      log(`[RC] Uploading to ${directory} without a listing: ${error}`);
      this.sender.send(RemoteControlPacket.GETFOLDER, (packet) => packet.writeString(directory));
      this.directory = directory;
      await delay(ENTER_FOLDER_DELAY_MS);
    }
  }
}
