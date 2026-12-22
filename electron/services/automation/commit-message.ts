const FALLBACK_TEMPLATE = '[graal-sync] manual commit';

export interface CommitTokens {
  readonly server: string;
  readonly account: string;
  /** What was synced: `scripts`, `files`, `script`, `file`, or `manual`. */
  readonly type: string;
  /** How many items were synced, or `manual`. */
  readonly count: string;
  /** The uploaded script or file, when the commit is about a single one. */
  readonly path?: string;
}

/** Fill the `{token}` placeholders of a commit template. Unknown ones stay as written. */
export function expandCommitTemplate(
  template: string,
  tokens: CommitTokens,
  now = new Date(),
): string {
  const iso = now.toISOString();
  const values = new Map<string, string | undefined>(
    Object.entries({
      ...tokens,
      date: iso.slice(0, 10),
      timestamp: iso.slice(0, 19).replace('T', ' '),
    }),
  );
  return (template || FALLBACK_TEMPLATE).replace(
    /\{(\w+)\}/g,
    (placeholder, name: string) => values.get(name) ?? placeholder,
  );
}
