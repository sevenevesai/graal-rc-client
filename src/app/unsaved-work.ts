const MAX_NAMES = 5;

export interface UnsavedWork {
  readonly scripts: readonly string[];
  readonly files: readonly string[];
  readonly isLevelModified: boolean;
}

/** Describe what ending the session would throw away, or null when everything is saved. */
export function describeUnsavedWork({
  scripts,
  files,
  isLevelModified,
}: UnsavedWork): string | null {
  const sentences = [
    ...describeItems('script', scripts),
    ...describeItems('file', files),
    ...(isLevelModified ? ['The level editor has unsaved changes.'] : []),
  ];
  return sentences.length > 0 ? sentences.join(' ') : null;
}

function describeItems(noun: string, items: readonly string[]): string[] {
  if (items.length === 0) return [];
  const names = items.slice(0, MAX_NAMES);
  if (items.length > MAX_NAMES) names.push(`and ${items.length - MAX_NAMES} more`);
  const subject = items.length === 1 ? `1 ${noun} has` : `${items.length} ${noun}s have`;
  return [`${subject} unsaved changes: ${names.join(', ')}.`];
}
