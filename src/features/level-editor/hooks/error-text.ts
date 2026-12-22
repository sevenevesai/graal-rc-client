/**
 * Message of a caught error for the user, without the "Error: " that converting an error to text
 * puts in front. Errors from the main process arrive already converted.
 */
export function errorText(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.replace(/^Error: /, '');
}
