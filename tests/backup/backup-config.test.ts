import { describe, expect, it } from 'vitest';
import { countConflicts, selectAllScripts } from '../../src/features/backup/archive-selection';
import {
  backupContents,
  DEFAULT_CONFIG,
  selectedScripts,
  toggleFolder,
  type BackupConfig,
} from '../../src/features/backup/backup-config';

const available = { weapons: ['*A', '*B'], classes: ['base'], npcs: ['Shop'] };

describe('selectedScripts', () => {
  it('takes every script of the included kinds', () => {
    const config: BackupConfig = {
      ...DEFAULT_CONFIG,
      includedGroups: { weapons: true, classes: false, npcs: true },
    };
    expect(selectedScripts(config, available)).toEqual({ ...available, classes: [] });
  });

  it('takes the picked scripts when not selecting all', () => {
    const config: BackupConfig = {
      ...DEFAULT_CONFIG,
      allScripts: false,
      selectedScripts: { weapons: new Set(['*B']), classes: new Set(), npcs: new Set() },
    };
    expect(selectedScripts(config, available)).toEqual({ weapons: ['*B'], classes: [], npcs: [] });
  });
});

describe('backupContents', () => {
  const config: BackupConfig = { ...DEFAULT_CONFIG, selectedFolders: new Set(['levels']) };

  it('takes only what the open tab selects', () => {
    expect(backupContents('scripts', config, available)).toMatchObject({
      scripts: available,
      folders: [],
    });
    expect(backupContents('folders', config, available)).toMatchObject({
      scripts: { weapons: [], classes: [], npcs: [] },
      folders: ['levels'],
    });
  });
});

describe('toggleFolder', () => {
  const selectedFolders = new Set(['levels', 'levels/a', 'levels2']);

  it('deselects subfolders together with their folder', () => {
    const config = { ...DEFAULT_CONFIG, selectedFolders };
    expect(toggleFolder(config, 'levels')).toEqual(new Set(['levels2']));
  });

  it('leaves subfolders alone when they are not included', () => {
    const config = { ...DEFAULT_CONFIG, selectedFolders, includeSubfolders: false };
    expect(toggleFolder(config, 'levels')).toEqual(new Set(['levels/a', 'levels2']));
  });
});

describe('archive selection', () => {
  const script = (name: string, isValid = true) => ({ name, isValid, script: '', errors: [] });
  const archive = {
    weapons: [
      { ...script('*A'), image: '' },
      { ...script('', false), image: '' },
    ],
    classes: [script('base'), script('extra')],
    npcs: [],
    warnings: [],
  };

  it('starts with every script that can be restored', () => {
    expect(selectAllScripts(archive)).toEqual({
      weapons: new Set(['*A']),
      classes: new Set(['base', 'extra']),
      npcs: new Set(),
    });
  });

  it('counts the scripts the server already has', () => {
    expect(countConflicts(archive, available)).toBe(2);
  });
});
