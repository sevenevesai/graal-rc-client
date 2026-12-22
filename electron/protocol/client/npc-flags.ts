export type NpcFlagValue = string | number | boolean | string[];
export type NpcFlags = Record<string, NpcFlagValue>;

/**
 * Reads `name=value` lines, separated by `\r\n`. Values become numbers and booleans only when they
 * convert back to the same text, so that saving them again changes nothing.
 */
export function parseNpcFlags(text: string): NpcFlags {
  const flags: NpcFlags = {};
  for (const line of text.split('\r\n')) {
    const entry = line.trim();
    const equals = entry.indexOf('=');
    if (equals > 0) flags[entry.slice(0, equals)] = parseValue(entry.slice(equals + 1));
  }
  return flags;
}

function parseValue(text: string): NpcFlagValue {
  if (String(parseFloat(text)) === text) return parseFloat(text);
  if (text === 'true') return true;
  if (text === 'false') return false;
  return text.includes(',') ? text.split(',') : text;
}

export function formatNpcFlags(flags: Readonly<NpcFlags>): string {
  return Object.entries(flags)
    .map(([name, value]) => `${name}=${Array.isArray(value) ? value.join(',') : value}`)
    .join('\r\n');
}
