import type {
  FileSelection,
  ScriptExportFormat,
  ScriptGroup,
  ScriptNames,
} from '../../../shared/backup';

/** A backup takes either scripts or folders: whatever the open tab selects. */
export type BackupSection = 'scripts' | 'folders';

export interface BackupConfig extends Omit<FileSelection, 'folders'> {
  readonly includedGroups: Readonly<Record<ScriptGroup, boolean>>;
  readonly allScripts: boolean;
  /** Used while `allScripts` is off. */
  readonly selectedScripts: Readonly<Record<ScriptGroup, ReadonlySet<string>>>;
  readonly scriptExportFormat: ScriptExportFormat;
  readonly selectedFolders: ReadonlySet<string>;
  readonly outputPath: string;
  readonly createZip: boolean;
}

export const DEFAULT_CONFIG: BackupConfig = {
  includedGroups: { weapons: true, classes: true, npcs: true },
  allScripts: true,
  selectedScripts: { weapons: new Set(), classes: new Set(), npcs: new Set() },
  scriptExportFormat: 'graal',
  selectedFolders: new Set(),
  includeSubfolders: true,
  fileTypeFilter: '',
  excludePatterns: '',
  outputPath: '',
  createZip: true,
};

export const NO_SCRIPTS: ScriptNames = { weapons: [], classes: [], npcs: [] };

export function countScripts({ weapons, classes, npcs }: ScriptNames): number {
  return weapons.length + classes.length + npcs.length;
}

export function selectedScripts(config: BackupConfig, available: ScriptNames): ScriptNames {
  const select = (group: ScriptGroup) => {
    if (!config.includedGroups[group]) return [];
    return config.allScripts ? available[group] : [...config.selectedScripts[group]];
  };
  return { weapons: select('weapons'), classes: select('classes'), npcs: select('npcs') };
}

/** What a backup started from `section` takes. */
export function backupContents(
  section: BackupSection,
  config: BackupConfig,
  available: ScriptNames,
): FileSelection & { readonly scripts: ScriptNames } {
  const { includeSubfolders, fileTypeFilter, excludePatterns } = config;
  return {
    scripts: section === 'scripts' ? selectedScripts(config, available) : NO_SCRIPTS,
    folders: section === 'folders' ? [...config.selectedFolders] : [],
    includeSubfolders,
    fileTypeFilter,
    excludePatterns,
  };
}

export function toggled<T>(set: ReadonlySet<T>, item: T): Set<T> {
  const next = new Set(set);
  if (!next.delete(item)) next.add(item);
  return next;
}

/** Deselecting a folder also deselects what is below it while subfolders are included. */
export function toggleFolder(config: BackupConfig, folder: string): Set<string> {
  const next = toggled(config.selectedFolders, folder);
  if (config.includeSubfolders && !next.has(folder)) {
    for (const path of next) if (path.startsWith(`${folder}/`)) next.delete(path);
  }
  return next;
}
