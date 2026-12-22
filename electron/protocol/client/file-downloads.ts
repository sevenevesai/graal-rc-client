import { PacketReader } from '../util/packet-reader';
import { comparablePath, isRequestedFile } from './file-paths';
import { PendingRequests } from './pending-requests';

const MOD_TIME_BYTES = 5;

/**
 * Matches file packets to download requests. Large files arrive between a start and an end packet,
 * in pieces that look like whole files.
 */
export class FileDownloads {
  /** Keyed by path as requested. */
  private readonly requests = new PendingRequests<Buffer>();
  private readonly largeFiles = new Map<string, Buffer[]>();
  private largeFileInProgress = false;

  get isReceivingLargeFile(): boolean {
    return this.largeFileInProgress;
  }

  pendingPaths(): string[] {
    return this.requests.all().map((request) => request.key);
  }

  expect(path: string, timeoutMs: number): Promise<Buffer> {
    return this.requests.add(path, timeoutMs, `Download timeout: ${path}`);
  }

  receiveFile(payload: Buffer): void {
    const reader = new PacketReader(payload);
    reader.skip(MOD_TIME_BYTES);
    const name = reader.readLength8String();
    const content = reader.read();
    const pieces = this.largeFiles.get(name);
    if (pieces) pieces.push(content);
    else this.resolve(name, content);
  }

  startLargeFile(name: string): void {
    this.largeFiles.set(name, []);
    this.largeFileInProgress = true;
  }

  endLargeFile(name: string): void {
    this.largeFileInProgress = false;
    const pieces = this.largeFiles.get(name);
    if (!pieces) return;
    this.largeFiles.delete(name);
    this.resolve(name, Buffer.concat(pieces));
  }

  /** The server answers a request for a file outside the current directory this way. */
  refuseFile(name: string): void {
    this.requestFor(name)?.reject(new Error('Server rejected file request'));
  }

  /** `path` comes from a log line, relative to the root or to the current directory. */
  refusePath(path: string, currentDirectory: string, error: Error): void {
    // Whole paths only: a refusal for levels/a/x.png says nothing about levels/b/x.png.
    const refused = comparablePath(path);
    const requests = this.requests.matching(
      (requested) =>
        comparablePath(requested) === refused ||
        comparablePath(currentDirectory + requested) === refused,
    );
    for (const request of requests) request.reject(error);
  }

  private resolve(name: string, content: Buffer): void {
    this.requestFor(name)?.resolve(content);
  }

  private requestFor(name: string) {
    return this.requests.find((requested) => isRequestedFile(requested, name));
  }
}
