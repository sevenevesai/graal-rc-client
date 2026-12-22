export interface NamedItem {
  readonly name: string;
}

export function sortByName<T extends NamedItem>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
}

/** Case-insensitive match of `query` against any of an item's searchable texts. */
export function filterByText<T>(
  items: readonly T[],
  query: string,
  textsOf: (item: T) => readonly string[],
): readonly T[] {
  if (!query.trim()) return items;
  const needle = query.toLowerCase();
  return items.filter((item) => textsOf(item).some((text) => text.toLowerCase().includes(needle)));
}
