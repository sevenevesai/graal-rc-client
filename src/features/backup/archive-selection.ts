import type {
  ParsedScript,
  ScriptArchive,
  ScriptCounts,
  ScriptGroup,
  ScriptNames,
} from '../../../shared/backup';

export type SelectedNames = Readonly<Record<ScriptGroup, ReadonlySet<string>>>;

export function validNames(scripts: readonly ParsedScript[]): Set<string> {
  return new Set(scripts.filter((script) => script.isValid).map((script) => script.name));
}

/** Everything that can be restored, which is what a restore starts from. */
export function selectAllScripts({ weapons, classes, npcs }: ScriptArchive): SelectedNames {
  return { weapons: validNames(weapons), classes: validNames(classes), npcs: validNames(npcs) };
}

export function toScriptNames({ weapons, classes, npcs }: SelectedNames): ScriptNames {
  return { weapons: [...weapons], classes: [...classes], npcs: [...npcs] };
}

export function countConflicts(archive: ScriptArchive, existing: ScriptNames): number {
  const count = (group: ScriptGroup) => {
    const names = new Set(existing[group]);
    return archive[group].filter((script) => names.has(script.name)).length;
  };
  return count('weapons') + count('classes') + count('npcs');
}

export function sumCounts({ weapons, classes, npcs }: ScriptCounts): number {
  return weapons + classes + npcs;
}
