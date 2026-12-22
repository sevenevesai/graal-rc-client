import { describe, expect, it } from 'vitest';

import { ALL_FUNCTIONS } from '../../src/editor/gs2/dataset';
import { CORE_FUNCTIONS } from '../../src/editor/gs2/core-functions';
import { EVENTS } from '../../src/editor/gs2/events';
import { GLOBAL_VARIABLES } from '../../src/editor/gs2/global-variables';
import { LEVEL_PROPERTIES } from '../../src/editor/gs2/level-properties';
import { MUDLIB_FUNCTIONS } from '../../src/editor/gs2/mudlib-functions';
import { NPC_PROPERTIES } from '../../src/editor/gs2/npc-properties';
import { PLAYER_PROPERTIES } from '../../src/editor/gs2/player-properties';

const datasets: Record<string, { name: string; description: string; category: string }[]> = {
  CORE_FUNCTIONS,
  MUDLIB_FUNCTIONS,
  ALL_FUNCTIONS,
  GLOBAL_VARIABLES,
  PLAYER_PROPERTIES,
  NPC_PROPERTIES,
  LEVEL_PROPERTIES,
  EVENTS,
};

function duplicates(names: string[]): string[] {
  const seen = new Set<string>();
  return names.filter((n) => seen.size === seen.add(n).size);
}

describe.each(Object.entries(datasets))('%s', (_label, entries) => {
  it('is not empty', () => {
    expect(entries.length).toBeGreaterThan(0);
  });

  it('has no duplicate names', () => {
    expect(duplicates(entries.map((e) => e.name.toLowerCase()))).toEqual([]);
  });

  it('describes every entry', () => {
    expect(entries.filter((e) => e.description.trim() === '').map((e) => e.name)).toEqual([]);
  });

  it('uses only the core and mudlib categories', () => {
    expect(entries.filter((e) => !['core', 'mudlib'].includes(e.category))).toEqual([]);
  });
});

describe('function datasets', () => {
  it('keeps core and mudlib entries disjoint', () => {
    const core = new Set(CORE_FUNCTIONS.map((f) => f.name.toLowerCase()));
    expect(MUDLIB_FUNCTIONS.filter((f) => core.has(f.name.toLowerCase()))).toEqual([]);
  });
});
