import { perfEnd, perfNow } from '../../../shared/perf/metrics';
import { recordFrame } from '../../perf/frame-recorder';
import type { Codec } from '../codec/codec';
import type { Format } from '../codec/format';
import type { FramingDiagnostics } from '../util/disconnect-reason';

/** Decodes the inbound frames of one connection and keeps what a framing diagnosis needs. */
export class FrameDecoder {
  private encryptedSize = 0;
  private decryptedSize = 0;
  private decipherErrors = 0;
  private readonly metric: string;

  constructor(
    private readonly label: 'rc' | 'nc',
    private readonly codec: Codec,
    private readonly format: Format,
  ) {
    this.metric = `${label}.decipher`;
  }

  /** Throws when the frame does not decode. */
  decode(frame: Buffer): Buffer {
    const t0 = perfNow();
    try {
      const packets = this.codec.decipher(this.format, frame);
      perfEnd(this.metric, t0, packets.length);
      recordFrame(this.label, packets);
      this.encryptedSize = frame.length;
      this.decryptedSize = packets.length;
      return packets;
    } catch (error) {
      this.decipherErrors++;
      throw error;
    }
  }

  get diagnostics(): FramingDiagnostics {
    return {
      frameEncryptedSize: this.encryptedSize,
      frameDecryptedSize: this.decryptedSize,
      decipherErrors: this.decipherErrors,
    };
  }
}
