/** NPC flags as the main process parses them; lists arrive as arrays. */
type NpcFlagValue = string | number | boolean | readonly string[];

/** One `key=value` per line, lists comma-separated, as the flags editor shows them. */
export function formatNpcFlags(flags: Readonly<Record<string, NpcFlagValue>>): string {
  return Object.entries(flags)
    .map(([key, value]) => `${key}=${Array.isArray(value) ? value.join(',') : String(value)}`)
    .join('\n');
}
