import { describe, expect, it } from 'vitest';
import { parseFlagsText, withFlagsText, withSavedFlags } from '../../src/app/scripts/npc-flags';
import type { OpenNPC } from '../../src/features/scripts/NpcsPanel';

const NPC: OpenNPC = {
  id: 1001,
  name: 'Guard',
  type: 'OBJECT',
  level: 'town.nw',
  script: '',
  isModified: false,
  viewMode: 'flags',
};

describe('parseFlagsText', () => {
  it('reads key=value lines and keeps further equals signs', () => {
    expect(parseFlagsText('hp=3\n  url=a=b  \n\n')).toEqual({ hp: '3', url: 'a=b' });
  });

  it('skips lines that are not flags', () => {
    expect(parseFlagsText('note\n=nameless\nempty=')).toEqual({ empty: '' });
  });
});

describe('NPC flag edits', () => {
  const loaded = withFlagsText(NPC, 'hp=3');

  it('takes the first text as the server copy', () => {
    expect(loaded).toMatchObject({ flagsLoaded: true, flagsModified: false });
    expect(withFlagsText(loaded, 'hp=4').flagsModified).toBe(true);
    expect(withFlagsText(withFlagsText(loaded, 'hp=4'), 'hp=3').flagsModified).toBe(false);
  });

  it('compares with the saved text after a save', () => {
    const saved = withSavedFlags(withFlagsText(loaded, 'hp=4'), 'hp=4');
    expect(saved.flagsModified).toBe(false);
    expect(withFlagsText(saved, 'hp=3').flagsModified).toBe(true);
  });
});
