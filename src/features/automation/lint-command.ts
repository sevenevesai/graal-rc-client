const count = (text: string, character: string) => text.split(character).length - 1;

/** The first likely mistake in a shell command, or null. A hint only: it never blocks saving. */
export function lintCommand(command: string): string | null {
  const text = command.trim();
  if (!text) return null;
  if (count(text, "'") % 2 !== 0) return 'Unmatched single quote';
  if (count(text, '"') % 2 !== 0) return 'Unmatched double quote';
  if (/[|&><]$/.test(text)) return 'Command ends with an incomplete operator';
  if (/^[|&><]/.test(text)) return 'Command starts with an operator';
  if (count(text, '(') !== count(text, ')')) return 'Unmatched parentheses';
  if (/\brm\s+(-rf?|--recursive)\s+[/\\]?$/.test(text)) return 'Destructive command targeting root';
  return null;
}
