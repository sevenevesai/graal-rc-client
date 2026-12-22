import { describe, expect, it } from 'vitest';
import { filterByText, sortByName } from '../../src/features/scripts/script-list';

const items = [
  { name: 'beta', level: 'town.nw' },
  { name: 'Alpha', level: 'beach.nw' },
];

describe('sortByName', () => {
  it('ignores case and leaves its input alone', () => {
    expect(sortByName(items).map((item) => item.name)).toEqual(['Alpha', 'beta']);
    expect(items[0].name).toBe('beta');
  });
});

describe('filterByText', () => {
  const textsOf = (item: (typeof items)[number]) => [item.name, item.level];

  it('matches any text, ignoring case', () => {
    expect(filterByText(items, 'BEACH', textsOf)).toEqual([items[1]]);
    expect(filterByText(items, 'bet', textsOf)).toEqual([items[0]]);
  });

  it('returns everything for a blank query', () => {
    expect(filterByText(items, '  ', textsOf)).toBe(items);
  });
});
