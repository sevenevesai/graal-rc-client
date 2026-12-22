import { openCaptureRoot, saveCapture } from './capture-files';

const AREA = 'player-props';

/** Save one raw `PLO_RC_PLAYERPROPS` payload with what the parser made of it. */
export function savePlayerPropsCapture(
  serverName: string,
  account: string,
  raw: Buffer,
  parsed: unknown,
  parseError: string | null,
): Promise<void> {
  return saveCapture({
    area: AREA,
    serverName,
    label: account,
    raw,
    details: { account, parseError, parsed },
  });
}

export function openCaptureFolder() {
  return openCaptureRoot(AREA);
}
