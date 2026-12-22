/** The flags in the editor text, one per line. Blank lines are not flags. */
export function parseFlagLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
}
