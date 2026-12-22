/** Flags or weapons from the editor, one per line. On Windows Monaco may end lines with CRLF. */
export function parseAttributeLines(text: string): string[] {
  return text.split(/\r?\n/).filter((line) => line.trim() !== '');
}

/**
 * The parts of a player-props snapshot that can be written back, as editor text. Everything else
 * in the snapshot is read-only here.
 */
export function restorableAttributes(snapshotJson: string): { flags: string; weapons: string } {
  const snapshot = JSON.parse(snapshotJson) as { flags?: unknown; weapons?: unknown };
  const toText = (lines: unknown) => (Array.isArray(lines) ? lines.join('\n') : '');
  return { flags: toText(snapshot.flags), weapons: toText(snapshot.weapons) };
}
