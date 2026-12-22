/** Line number from a compiler message such as "error: missing semicolon at line 18: ...". */
export function errorLine(message: string): number | null {
  const match = /at line (\d+):/i.exec(message);
  return match ? parseInt(match[1], 10) : null;
}
