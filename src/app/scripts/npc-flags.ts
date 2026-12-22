import type { OpenNPC } from '../../features/scripts/NpcsPanel';

/** Parse the editor's `key=value` lines. Lines without a key or `=` are ignored. */
export function parseFlagsText(text: string): Record<string, string> {
  const flags: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    const separator = trimmed.indexOf('=');
    if (separator > 0) flags[trimmed.slice(0, separator)] = trimmed.slice(separator + 1);
  }
  return flags;
}

/** The first text an NPC tab receives is what the server sent; later ones are edits to it. */
export function withFlagsText(npc: OpenNPC, flags: string): OpenNPC {
  if (!npc.flagsLoaded) {
    return { ...npc, flags, originalFlags: flags, flagsLoaded: true, flagsModified: false };
  }
  return { ...npc, flags, flagsModified: flags !== (npc.originalFlags ?? '') };
}

export function withSavedFlags(npc: OpenNPC, flags: string): OpenNPC {
  return { ...npc, originalFlags: flags, flagsModified: (npc.flags ?? '') !== flags };
}
