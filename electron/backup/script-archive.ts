import type { ScriptArchive } from '../../shared/backup';
import type { ScriptKind } from '../../shared/scripts';
import { log } from '../logger';
import { ArchiveError, openArchive, type ArchiveFile } from './archive';
import {
  GRAAL_FOLDERS,
  NPC_HEADER,
  parseClassFile,
  parseNpcFile,
  parseWeaponFile,
  WEAPON_HEADER,
} from './script-formats';

/** Parse every script in a `graal` backup. Files that don't look like scripts become warnings. */
export function readScriptArchive(archivePath: string): ScriptArchive {
  const files = openArchive(archivePath);
  const inFolder = (kind: ScriptKind) =>
    files.filter((file) => file.path.startsWith(`${GRAAL_FOLDERS[kind]}/`));
  const weaponFiles = inFolder('weapon');
  const classFiles = inFolder('class');
  const npcFiles = inFolder('npc');
  if (weaponFiles.length + classFiles.length + npcFiles.length === 0) {
    throw new ArchiveError('Archive does not contain weapons/, scripts/, or npcs/ folders');
  }

  const warnings: string[] = [];
  const archive = {
    weapons: parseFiles(weaponFiles, parseWeaponFile, warnings, WEAPON_HEADER),
    classes: parseFiles(classFiles, parseClassFile, warnings),
    npcs: parseFiles(npcFiles, parseNpcFile, warnings, NPC_HEADER),
    warnings,
  };
  const { weapons, classes, npcs } = archive;
  if (weapons.length + classes.length + npcs.length === 0) {
    throw new ArchiveError('No valid scripts found in archive');
  }
  log(
    `[Restore] ${archivePath}: ${weapons.length} weapons, ${classes.length} classes, ${npcs.length} NPCs`,
  );
  return archive;
}

function parseFiles<T extends { readonly errors: readonly string[] }>(
  files: readonly ArchiveFile[],
  parse: (content: string, filename: string) => T,
  warnings: string[],
  header = '',
): T[] {
  const scripts: T[] = [];
  for (const file of files) {
    if (!file.name.endsWith('.txt')) continue;
    const content = file.read().toString('utf8');
    if (!content.startsWith(header)) {
      warnings.push(`${file.name}: Missing ${header} header, skipping`);
      continue;
    }
    const script = parse(content, file.name);
    if (script.errors.length > 0) warnings.push(`${file.name}: ${script.errors.join(', ')}`);
    scripts.push(script);
  }
  return scripts;
}
