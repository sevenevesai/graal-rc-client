/** An encoded count and a separator, which the client does not need. */
const HEADER_BYTES = 3;
const ENTRY_SEPARATOR = '\x81';
const FLAG_START = /serverr?\.[^=]+?=/y;

/**
 * Reads the server flags packet into `name=value` entries.
 *
 * Entries are separated by byte 0x81 on some servers and by a single other byte, usually `|`, on
 * others. Values can contain that byte too, so a value ends where the next `server.` or `serverr.`
 * name starts outside quotes, minus the separator before it.
 */
export function parseServerFlags(payload: Buffer): string[] {
  return payload
    .toString('latin1', HEADER_BYTES)
    .split(ENTRY_SEPARATOR)
    .flatMap((group) => (group.trim() ? splitFlags(group) : []));
}

function splitFlags(group: string): string[] {
  const flags: string[] = [];
  let position = 0;
  while (position < group.length) {
    const start = matchFlagStart(group, position);
    if (!start) {
      if (!isSeparator(group, position)) break;
      position++;
      continue;
    }
    const valueStart = position + start.length;
    const next = findNextFlag(group, valueStart);
    const valueEnd = next < group.length && next > valueStart ? next - 1 : next;
    flags.push(`${start.slice(0, -1).trim()}=${group.slice(valueStart, valueEnd)}`);
    position = next;
  }
  return flags;
}

/** `server.name=` at exactly this position. */
function matchFlagStart(text: string, position: number): string | null {
  FLAG_START.lastIndex = position;
  return FLAG_START.exec(text)?.[0] ?? null;
}

function findNextFlag(text: string, from: number): number {
  let insideQuotes = false;
  for (let i = from; i < text.length; i++) {
    if (text[i] === '"') insideQuotes = !insideQuotes;
    else if (!insideQuotes && matchFlagStart(text, i)) return i;
  }
  return text.length;
}

function isSeparator(text: string, position: number): boolean {
  return text[position] === '|' || text.charCodeAt(position) < 0x20;
}
