import { describe, expect, it } from 'vitest';
import {
  decodeGraalFilename,
  encodeGraalFilename,
  formatGs2File,
  formatNpcFile,
  formatWeaponFile,
  parseClassFile,
  parseNpcFile,
  parseWeaponFile,
  scriptFilename,
  scriptNameFromFilename,
} from '../../electron/backup/script-formats';

describe('script file names', () => {
  it('encodes everything but letters and digits as a decimal character code', () => {
    expect(encodeGraalFilename('*Name-1_a b')).toBe('%042Name%0451%095a%032b');
    expect(encodeGraalFilename('weapons/Example')).toBe('weapons%047Example');
  });

  it.each(['*Example', '-System/Main', '100% sure', '%042', 'Caf\u00e9'])(
    'restores %j from its encoded form',
    (name) => {
      expect(decodeGraalFilename(encodeGraalFilename(name))).toBe(name);
      for (const kind of ['weapon', 'npc'] as const) {
        const filename = scriptFilename(kind, name, 'graal');
        expect(scriptNameFromFilename(kind, filename)).toBe(name);
      }
    },
  );

  it('leaves percent signs without three digits alone', () => {
    expect(decodeGraalFilename('50%off%04x')).toBe('50%off%04x');
  });

  it('keeps class names readable and only replaces what file systems reject', () => {
    expect(scriptFilename('class', 'player_base', 'graal')).toBe('player_base.txt');
    expect(scriptFilename('class', 'ui/window', 'graal')).toBe('ui%047window.txt');
    expect(scriptNameFromFilename('class', 'ui%047window.txt')).toBe('ui/window');
    expect(scriptNameFromFilename('class', 'player_base.txt')).toBe('player_base');
  });

  it('rejects names that do not follow the convention', () => {
    expect(scriptNameFromFilename('weapon', 'npcExample.txt')).toBeNull();
    expect(scriptNameFromFilename('npc', 'npcExample.gs2')).toBeNull();
  });
});

describe('weapon files', () => {
  const weapon = {
    name: '*Example',
    image: 'icon.png',
    script: 'function onCreated() {\n  echo("hi");\n}',
  };

  it('round-trips', () => {
    const parsed = parseWeaponFile(formatWeaponFile(weapon), 'weapon%042Example.txt');
    expect(parsed).toEqual({ ...weapon, isValid: true, errors: [] });
  });

  it('round-trips without an image or script', () => {
    const empty = { name: 'Example', image: '', script: '' };
    expect(parseWeaponFile(formatWeaponFile(empty), 'weaponExample.txt')).toEqual({
      ...empty,
      isValid: true,
      errors: [],
    });
  });

  it('falls back to the file name', () => {
    const parsed = parseWeaponFile('GRAWP001\nSCRIPT\n//x\nSCRIPTEND', 'weapon%042Example.txt');
    expect(parsed).toMatchObject({ name: '*Example', isValid: true });
    expect(parsed.errors).toEqual(['Missing REALNAME, using filename']);
  });

  it('is invalid without any name', () => {
    expect(parseWeaponFile('GRAWP001', 'other.txt')).toMatchObject({
      isValid: false,
      errors: [
        'Missing REALNAME and cannot extract from filename',
        'Empty or missing script block',
      ],
    });
  });
});

describe('NPC files', () => {
  const metadata = {
    name: 'Example NPC',
    id: 1234,
    type: 'OBJECT',
    scripter: 'player1',
    image: 'npc.png',
    startLevel: 'start.nw',
    startX: '30.5',
    startY: '31',
    level: 'town.nw',
    x: '12',
    y: '14',
    ani: 'idle',
    head: 'head1.png',
    body: 'body1.png',
    sword: 'sword1.png',
    shield: 'shield1.png',
    joinedClasses: ['base', 'shop'],
    flags: { count: 3, list: ['a', 'b'], formula: 'a=b' },
  };

  it('round-trips, with flag values as the text the server uses', () => {
    const file = formatNpcFile(metadata, 'function onCreated() {\n}');
    expect(parseNpcFile(file, 'npcExample%032NPC.txt')).toEqual({
      ...metadata,
      flags: { count: '3', list: 'a,b', formula: 'a=b' },
      script: 'function onCreated() {\n}',
      isValid: true,
      errors: [],
    });
  });

  it('leaves out missing metadata', () => {
    const file = formatNpcFile({ name: 'Example', id: 1000, type: '', flags: {} }, '');
    expect(file).toBe('GRNPC001\nNAME Example\nID 1000\nTYPE OBJECT\nNPCSCRIPT\n\nNPCSCRIPTEND');
  });

  it.each([
    ['', -1, 'Missing or invalid ID (will auto-assign)'],
    ['ID abc', -1, 'Missing or invalid ID (will auto-assign)'],
    ['ID 10000', 10000, 'ID 10000 is reserved for Control-NPC'],
    ['ID 12', 12, 'ID 12 is below typical range (1000+)'],
  ])('reports the unusable id in %j', (line, id, error) => {
    const content = `GRNPC001\nNAME Example\n${line}\nNPCSCRIPT\n//x\nNPCSCRIPTEND`;
    expect(parseNpcFile(content, 'npcExample.txt')).toMatchObject({ id, errors: [error] });
  });
});

describe('class files', () => {
  it('takes the name from the file and the whole content as script', () => {
    expect(parseClassFile('//#CLIENTSIDE\n\n', 'player_base.txt')).toEqual({
      name: 'player_base',
      script: '//#CLIENTSIDE',
      isValid: true,
      errors: [],
    });
  });

  it('flags an empty script', () => {
    expect(parseClassFile('\n', 'empty.txt').errors).toEqual(['Empty script content']);
  });
});

describe('gs2 files', () => {
  it('describes the script in a comment', () => {
    const script = { name: 'Example', script: '//x', image: 'icon.png' };
    expect(formatGs2File('weapon', script)).toBe('// Weapon: Example\n// Image: icon.png\n\n//x');
    expect(formatGs2File('npc', script)).toBe('// NPC: Example\n\n//x');
  });
});
