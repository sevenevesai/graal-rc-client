import { openCaptureRoot, saveCapture } from './capture-files';

const AREA = 'server-flags';

/** Save one raw `PLO_RC_SERVERFLAGS` payload with what the parser made of it. */
export function saveServerFlagsCapture(
  serverName: string,
  raw: Buffer,
  parsedText: string,
  parsedFlagCount: number,
  parseError: string | null,
): Promise<void> {
  return saveCapture({
    area: AREA,
    serverName,
    raw,
    details: { parseError, parsedFlagCount, parsedText },
  });
}

export function openServerFlagsCaptureFolder() {
  return openCaptureRoot(AREA);
}
