/** Drop the differences a server round trip introduces: line endings and trailing whitespace. */
function normalize(script: string): string {
  return script
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n+$/, '');
}

export function isSameScript(a: string, b: string): boolean {
  return normalize(a) === normalize(b);
}
