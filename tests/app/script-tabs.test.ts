import { describe, expect, it } from 'vitest';
import { isSameScript } from '../../src/app/scripts/script-compare';
import {
  changeTab,
  closeTab,
  openTab,
  withEdit,
  withSaved,
  type ScriptTab,
  type ScriptTabs,
} from '../../src/app/scripts/script-tabs';

const tab = (name: string, script = ''): ScriptTab => ({
  name,
  script,
  serverScript: script,
  isModified: false,
});
const names = (state: ScriptTabs<ScriptTab>) => state.tabs.map(({ name }) => name);
const EMPTY: ScriptTabs<ScriptTab> = { tabs: [], active: null };
const THREE = ['a', 'b', 'c'].reduce((state, name) => openTab(state, tab(name)), EMPTY);

describe('opening and closing tabs', () => {
  it('shows a new tab', () => {
    expect(names(THREE)).toEqual(['a', 'b', 'c']);
    expect(THREE.active).toBe('c');
  });

  it('keeps the edits of a tab that is opened again', () => {
    const edited = changeTab(THREE, 'a', (open) => withEdit(open, 'edited'));
    const reopened = openTab(edited, tab('a', 'from server'));
    expect(names(reopened)).toEqual(['a', 'b', 'c']);
    expect(reopened.active).toBe('a');
    expect(reopened.tabs[0].script).toBe('edited');
  });

  it('moves to the last tab when the active one closes', () => {
    expect(closeTab({ ...THREE, active: 'a' }, 'a')).toMatchObject({ active: 'c' });
    expect(closeTab({ tabs: [tab('a')], active: 'a' }, 'a')).toEqual(EMPTY);
  });

  it('stays where it is when another tab closes', () => {
    expect(closeTab(THREE, 'a').active).toBe('c');
    expect(closeTab({ ...THREE, active: null }, 'a').active).toBeNull();
  });
});

describe('the modified marker', () => {
  it('follows the difference from the server copy', () => {
    const edited = withEdit(tab('a', 'old'), 'new');
    expect(edited.isModified).toBe(true);
    expect(withEdit(edited, 'old').isModified).toBe(false);
  });

  it('is set by any edit when the server copy is unknown', () => {
    const docked = { ...tab('a', 'text'), serverScript: undefined };
    expect(withEdit(docked, 'text').isModified).toBe(true);
  });

  it('is cleared by a save, unless the user typed on meanwhile', () => {
    const edited = withEdit(tab('a', 'old'), 'new');
    expect(withSaved(edited, 'new')).toMatchObject({ serverScript: 'new', isModified: false });
    expect(withSaved(withEdit(edited, 'newer'), 'new')).toMatchObject({
      script: 'newer',
      serverScript: 'new',
      isModified: true,
    });
  });
});

describe('isSameScript', () => {
  it('ignores line endings and trailing whitespace', () => {
    expect(isSameScript('a\r\nb  \r\n\r\n', 'a\nb')).toBe(true);
    expect(isSameScript('a\rb', 'a\nb')).toBe(true);
  });

  it('notices indentation and blank lines in between', () => {
    expect(isSameScript('  a', 'a')).toBe(false);
    expect(isSameScript('a\n\nb', 'a\nb')).toBe(false);
  });
});
