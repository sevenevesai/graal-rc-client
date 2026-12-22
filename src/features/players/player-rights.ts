interface RightDefinition {
  bit: number;
  label: string;
  description: string;
}

/** Bit 13 is not used. */
export const RIGHT_DEFINITIONS: readonly RightDefinition[] = [
  { bit: 0, label: 'Warp to XY', description: 'Can warp to specific coordinates' },
  { bit: 1, label: 'Warp to Player', description: 'Can teleport to any player' },
  { bit: 2, label: 'Warp Player', description: 'Can teleport players to locations' },
  { bit: 3, label: 'Update Level', description: 'Can update/refresh levels' },
  { bit: 4, label: 'Disconnect', description: 'Can disconnect players' },
  { bit: 5, label: 'View Attributes', description: 'Can view player attributes' },
  { bit: 6, label: 'Set Attributes', description: 'Can modify player attributes' },
  { bit: 7, label: 'Set Own Attributes', description: 'Can modify own attributes' },
  { bit: 8, label: 'Reset Attributes', description: 'Can reset player attributes' },
  { bit: 9, label: 'Admin Message', description: 'Can send admin messages' },
  { bit: 10, label: 'Change Rights', description: 'Can modify staff rights' },
  { bit: 11, label: 'Ban Players', description: 'Can ban/unban players' },
  { bit: 12, label: 'Comments', description: 'Can view/edit comments' },
  { bit: 14, label: 'Staff Accounts', description: 'Can manage staff accounts' },
  { bit: 15, label: 'Server Flags', description: 'Can modify server flags' },
  { bit: 16, label: 'Server Options', description: 'Can change server options' },
  { bit: 17, label: 'Folder Configuration', description: 'Can configure folders' },
  { bit: 18, label: 'Folder Rights', description: 'Can modify folder rights' },
  { bit: 19, label: 'NPC Control', description: 'Can access NPC server control' },
];

export function hasRight(rights: number, bit: number): boolean {
  return (rights & (1 << bit)) !== 0;
}

/** Arithmetic instead of XOR: the field has 35 bits, and XOR would drop those above 32. */
export function toggleRight(rights: number, bit: number): number {
  return hasRight(rights, bit) ? rights - 2 ** bit : rights + 2 ** bit;
}

/** The server's `"rw levels/*","r docs/*"` list as one rule per line. */
export function folderAccessToText(folderAccess: string): string {
  return folderAccess
    .split('","')
    .map((rule) => rule.replace(/^"|"$/g, '').trim())
    .filter((rule) => rule !== '')
    .join('\n');
}

export function textToFolderAccess(text: string): string {
  return text
    .split('\n')
    .map((rule) => rule.trim())
    .filter((rule) => rule !== '')
    .map((rule) => `"${rule}"`)
    .join(',');
}
