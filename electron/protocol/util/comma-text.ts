/**
 * Converts between multi-line text and CommaText, the protocol's CSV-like form: every line in
 * double quotes, lines separated by commas, embedded quotes doubled.
 *
 *   one\ntwo "quoted"   <->   "one","two ""quoted"""
 */
export class CommaTextConverter {
  /** Accepts `\n` and `\r\n`. Empty lines are kept as `""`. */
  convertToCommaText(text: string): string {
    return text
      .replace(/\r/g, '')
      .split('\n')
      .map((line) => `"${line.replace(/"/g, '""')}"`)
      .join(',');
  }

  /** Lines come back separated by `\r\n`. Unquoted values are accepted as they are. */
  convertToString(commaText: string): string {
    const lines: string[] = [];
    let start = 0;
    let insideQuotes = false;
    let isQuoted = false;

    for (let i = 0; i < commaText.length; i++) {
      if (commaText[i] === '"') {
        if (insideQuotes && commaText[i + 1] === '"') {
          i++;
          continue;
        }
        insideQuotes = !insideQuotes;
        isQuoted = true;
      }
      if (insideQuotes) continue;

      const isSeparator = commaText[i] === ',';
      if (!isSeparator && i + 1 < commaText.length) continue;

      const value = commaText.slice(start, isSeparator ? i : i + 1);
      lines.push(isQuoted ? unquote(value) : value);
      start = i + 1;
      isQuoted = false;
    }
    return lines.join('\r\n');
  }
}

function unquote(value: string): string {
  return value
    .slice(1, -1)
    .replace(/""/g, '"')
    .replace(/[\r\n]/g, '');
}
