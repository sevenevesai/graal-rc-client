/**
 * The text formats a Graal server stores scripts in: `GRAWP001` for weapons, `GRNPC001` for NPCs,
 * and the bare script for classes. Backups use them so a file can be restored here or uploaded to
 * a server's own folders. `.gs2` files are export-only: a readable header and the script.
 */
import type {
  NpcFields,
  ParsedNpc,
  ParsedScript,
  ParsedWeapon,
  ScriptExportFormat,
} from '../../shared/backup';
import type { ScriptKind } from '../../shared/scripts';

export const WEAPON_HEADER = 'GRAWP001';
export const NPC_HEADER = 'GRNPC001';

/** Lower ids belong to the server's built-in NPCs. */
export const FIRST_NPC_ID = 1000;
export const CONTROL_NPC_ID = 10000;

const DEFAULT_NPC_TYPE = 'OBJECT';

/** Folders of a server, and of a `graal` backup, by the scripts they hold. */
export const GRAAL_FOLDERS: Record<ScriptKind, string> = {
  weapon: 'weapons',
  class: 'scripts',
  npc: 'npcs',
};

const GS2_FOLDERS: Record<ScriptKind, string> = {
  weapon: 'scripts/weapons',
  class: 'scripts/classes',
  npc: 'scripts/npcs',
};

export function scriptFolder(kind: ScriptKind, format: ScriptExportFormat): string {
  return format === 'graal' ? GRAAL_FOLDERS[kind] : GS2_FOLDERS[kind];
}

/**
 * Encode a name the way Graal servers name script files: everything but ASCII letters and digits
 * becomes `%` and a three-digit decimal character code, so `*` is `%042`. Graal text is Latin-1,
 * so three digits always suffice.
 */
export function encodeGraalFilename(name: string): string {
  return name.replace(/[^0-9A-Za-z]/g, encodeCharacter);
}

/** Same encoding, but only for what file systems reject, which keeps file names readable. */
function encodeForbiddenCharacters(name: string): string {
  // eslint-disable-next-line no-control-regex -- Windows rejects control characters
  return name.replace(/[<>:"/\\|?*%\x00-\x1f]/g, encodeCharacter);
}

const encodeCharacter = (char: string) => `%${String(char.charCodeAt(0)).padStart(3, '0')}`;

export function decodeGraalFilename(encoded: string): string {
  return encoded.replace(/%(\d{3})/g, (_match, code: string) => String.fromCharCode(Number(code)));
}

export function scriptFilename(kind: ScriptKind, name: string, format: ScriptExportFormat): string {
  if (format === 'gs2') return `${encodeForbiddenCharacters(name)}.gs2`;
  // Servers store classes under their plain name. The file name is the only place it is kept.
  if (kind === 'class') return `${encodeForbiddenCharacters(name)}.txt`;
  return `${kind}${encodeGraalFilename(name)}.txt`;
}

/** The script name a `graal` file name stands for, or null when it doesn't follow the convention. */
export function scriptNameFromFilename(kind: ScriptKind, filename: string): string | null {
  if (!filename.endsWith('.txt')) return null;
  const baseName = filename.slice(0, -'.txt'.length);
  if (kind === 'class') return decodeGraalFilename(baseName);
  return baseName.startsWith(kind) ? decodeGraalFilename(baseName.slice(kind.length)) : null;
}

export function formatGs2File(
  kind: ScriptKind,
  script: { name: string; script: string; image?: string },
): string {
  const label = { weapon: 'Weapon', class: 'Class', npc: 'NPC' }[kind];
  const image = kind === 'weapon' ? `// Image: ${script.image ?? ''}\n` : '';
  return `// ${label}: ${script.name}\n${image}\n${script.script}`;
}

export function formatWeaponFile(weapon: { name: string; image: string; script: string }): string {
  return [
    WEAPON_HEADER,
    `REALNAME ${weapon.name}`,
    `IMAGE ${weapon.image}`,
    'SCRIPT',
    weapon.script,
    'SCRIPTEND',
  ].join('\n');
}

export function parseWeaponFile(content: string, filename: string): ParsedWeapon {
  const { headers, script, hasScript } = splitScriptFile(content, 'SCRIPT', 'SCRIPTEND');
  const errors: string[] = [];
  let name = '';
  let image = '';
  for (const [keyword, value] of headers) {
    if (keyword === 'REALNAME') name = value;
    else if (keyword === 'IMAGE') image = value;
  }

  name ||= nameFromFilename('weapon', filename, 'REALNAME', errors);
  if (!hasScript) errors.push('Empty or missing script block');
  return { name, image, script, isValid: name !== '', errors };
}

/** The fields of a `GRNPC001` file that are plain `KEYWORD value` lines, in file order. */
const NPC_FIELDS: readonly (readonly [keyword: string, field: keyof NpcFields])[] = [
  ['SCRIPTER', 'scripter'],
  ['IMAGE', 'image'],
  ['STARTLEVEL', 'startLevel'],
  ['STARTX', 'startX'],
  ['STARTY', 'startY'],
  ['LEVEL', 'level'],
  ['X', 'x'],
  ['Y', 'y'],
  ['ANI', 'ani'],
  ['HEAD', 'head'],
  ['BODY', 'body'],
  ['SWORD', 'sword'],
  ['SHIELD', 'shield'],
];

export interface NpcMetadata extends Partial<NpcFields> {
  readonly name: string;
  readonly id: number;
  readonly type: string;
  readonly joinedClasses?: readonly string[];
  readonly flags: Readonly<Record<string, unknown>>;
}

export function formatNpcFile(npc: NpcMetadata, script: string): string {
  const lines = [
    NPC_HEADER,
    `NAME ${npc.name}`,
    `ID ${npc.id}`,
    `TYPE ${npc.type || DEFAULT_NPC_TYPE}`,
  ];
  for (const [keyword, field] of NPC_FIELDS) {
    if (npc[field]) lines.push(`${keyword} ${npc[field]}`);
  }
  for (const [flag, value] of Object.entries(npc.flags)) lines.push(`FLAG ${flag}=${value}`);
  if (npc.joinedClasses?.length) lines.push(`JOINEDCLASSES ${npc.joinedClasses.join(',')}`);
  lines.push('NPCSCRIPT', script, 'NPCSCRIPTEND');
  return lines.join('\n');
}

export function parseNpcFile(content: string, filename: string): ParsedNpc {
  const { headers, script, hasScript } = splitScriptFile(content, 'NPCSCRIPT', 'NPCSCRIPTEND');
  const errors: string[] = [];
  const fields = Object.fromEntries(NPC_FIELDS.map(([, field]) => [field, ''])) as Record<
    keyof NpcFields,
    string
  >;
  const fieldByKeyword = new Map(NPC_FIELDS);
  const flags: Record<string, string> = {};
  const joinedClasses: string[] = [];
  let name = '';
  let id = NaN;
  let type = DEFAULT_NPC_TYPE;

  for (const [keyword, value] of headers) {
    const field = fieldByKeyword.get(keyword);
    if (field) fields[field] = value;
    else if (keyword === 'NAME') name = value;
    else if (keyword === 'ID') id = parseInt(value, 10);
    else if (keyword === 'TYPE') type = value;
    else if (keyword === 'JOINEDCLASSES') joinedClasses.push(...splitClassList(value));
    else if (keyword === 'FLAG') {
      const equals = value.indexOf('=');
      if (equals > 0) flags[value.slice(0, equals)] = value.slice(equals + 1);
    }
  }

  name ||= nameFromFilename('npc', filename, 'NAME', errors);
  if (isNaN(id) || id === -1) {
    errors.push('Missing or invalid ID (will auto-assign)');
    id = -1;
  } else if (id === CONTROL_NPC_ID) {
    errors.push(`ID ${CONTROL_NPC_ID} is reserved for Control-NPC`);
  } else if (id < FIRST_NPC_ID) {
    errors.push(`ID ${id} is below typical range (${FIRST_NPC_ID}+)`);
  }
  if (!hasScript) errors.push('Empty or missing script block');

  return { name, id, type, ...fields, joinedClasses, flags, script, isValid: name !== '', errors };
}

/** A class file is the script itself; the name exists only as the file name. */
export function parseClassFile(content: string, filename: string): ParsedScript {
  const script = content.trimEnd();
  const name = scriptNameFromFilename('class', filename);
  if (!name) {
    const errors = ['Cannot extract class name from filename'];
    return { name: '', script, isValid: false, errors };
  }
  return { name, script, isValid: true, errors: script ? [] : ['Empty script content'] };
}

/** Separate the `KEYWORD value` lines of a script file from the script between its markers. */
function splitScriptFile(content: string, begin: string, end: string) {
  const headers: [keyword: string, value: string][] = [];
  const scriptLines: string[] = [];
  let inScript = false;

  for (const line of content.split('\n')) {
    const trimmed = line.trimEnd();
    if (inScript) {
      if (trimmed === end) inScript = false;
      else scriptLines.push(line);
    } else if (trimmed === begin) {
      inScript = true;
    } else {
      const space = trimmed.indexOf(' ');
      if (space > 0) headers.push([trimmed.slice(0, space), trimmed.slice(space + 1)]);
    }
  }
  return { headers, script: scriptLines.join('\n').trimEnd(), hasScript: scriptLines.length > 0 };
}

function nameFromFilename(
  kind: ScriptKind,
  filename: string,
  keyword: string,
  errors: string[],
): string {
  const name = scriptNameFromFilename(kind, filename);
  errors.push(
    name
      ? `Missing ${keyword}, using filename`
      : `Missing ${keyword} and cannot extract from filename`,
  );
  return name ?? '';
}

const splitClassList = (value: string) =>
  value
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
