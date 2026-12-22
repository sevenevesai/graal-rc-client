import { setTimeout as delay } from 'node:timers/promises';
import { RemoteControlPacket } from '../packets/remote-control-packet';
import { buildPacket } from '../util/packet-writer';
import { splitFilePath } from './file-paths';
import type { PacketSender } from './packet-sender';

const CHUNK_BYTES = 32_000;
const NEWLINE = 0x0a;
/** Pauses that keep a large upload from overwhelming the server. */
const CHUNK_DELAY_MS = 100;
const START_END_DELAY_MS = 50;

/**
 * Uploads files, one at a time. File packets carry no transfer id: the server adds every wrapped
 * piece to the large upload that was started last. A second file sent in between, even a small one,
 * would end up inside the first.
 */
export class FileUploads {
  private lastUpload: Promise<void> = Promise.resolve();
  private largeUploadInProgress = false;

  /** @param enterFolder makes a folder the server's current directory, which uploads go to; empty for the root */
  constructor(
    private readonly sender: PacketSender,
    private readonly enterFolder: (folder: string) => Promise<void>,
  ) {}

  get isSendingLargeFile(): boolean {
    return this.largeUploadInProgress;
  }

  upload(path: string, content: Buffer): Promise<void> {
    const run = () => this.send(path, content);
    // Also continues after a failed upload, whose own caller sees the error.
    this.lastUpload = this.lastUpload.then(run, run);
    return this.lastUpload;
  }

  private async send(path: string, content: Buffer): Promise<void> {
    const { folder, name } = splitFilePath(path);
    await this.enterFolder(folder);

    if (content.length >= CHUNK_BYTES) {
      this.largeUploadInProgress = true;
      try {
        await this.sendInChunks(name, content);
      } finally {
        this.largeUploadInProgress = false;
      }
    } else if (content.includes(NEWLINE)) {
      this.sender.sendBytes(buildWrappedFile(name, content));
    } else {
      this.sender.send(RemoteControlPacket.SAVEFILE, (packet) => {
        packet.writeLength8String(name);
        packet.writeBytes(content);
      });
    }
  }

  private async sendInChunks(name: string, content: Buffer): Promise<void> {
    this.sender.send(RemoteControlPacket.UPLOADSTART, (packet) => packet.writeString(name));
    await delay(START_END_DELAY_MS);

    for (let start = 0; start < content.length; start += CHUNK_BYTES) {
      if (start > 0) await delay(CHUNK_DELAY_MS);
      const chunk = content.subarray(start, start + CHUNK_BYTES);
      this.sender.sendBytes(buildWrappedFile(name, chunk));
    }

    this.sender.send(RemoteControlPacket.UPLOADEND, (packet) => packet.writeString(name));
    await delay(START_END_DELAY_MS);
  }
}

/**
 * A file packet inside a RAWDATA wrapper, which announces its length so that the content may
 * contain newline bytes.
 */
function buildWrappedFile(name: string, content: Buffer): Buffer {
  const file = buildPacket(RemoteControlPacket.SAVEFILE, (packet) => {
    packet.writeInt8(name.length);
    packet.writeString(name);
    packet.writeBytes(content);
  });
  const wrapper = buildPacket(RemoteControlPacket.RAWDATA, (packet) =>
    packet.writeInt24(file.length),
  );
  return Buffer.concat([wrapper, file]);
}
