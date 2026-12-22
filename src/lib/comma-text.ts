/**
 * CommaText is how the protocol packs multi-line text: every line quoted, quotes doubled, lines
 * joined by commas. `"a","say ""hi"""` is the two lines `a` and `say "hi"`.
 */

export function commaTextToPlain(commaText: string): string {
  const lines: string[] = [];
  let line = '';
  let isQuoted = false;

  for (let i = 0; i < commaText.length; i++) {
    const char = commaText[i];
    if (char === '"') {
      if (isQuoted && commaText[i + 1] === '"') {
        line += '"';
        i++;
      } else {
        isQuoted = !isQuoted;
      }
    } else if (char === ',' && !isQuoted) {
      lines.push(line);
      line = '';
    } else if (!isQuoted || (char !== '\r' && char !== '\n')) {
      line += char;
    }
  }
  // A trailing comma ends the last line instead of starting an empty one.
  if (commaText !== '' && (isQuoted || !commaText.endsWith(','))) lines.push(line);

  return lines.join('\n');
}

export function plainToCommaText(plain: string): string {
  return plain
    .split('\n')
    .map((line) => `"${line.replace(/\r/g, '').replace(/"/g, '""')}"`)
    .join(',');
}
