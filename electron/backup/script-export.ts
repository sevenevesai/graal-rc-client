import * as fs from 'node:fs/promises';
import path from 'node:path';
import type { ScriptExportFormat, ScriptNames } from '../../shared/backup';
import type { ScriptKind } from '../../shared/scripts';
import { log } from '../logger';
import { isScriptReadable } from '../protocol/client/folder-rights';
import type { NCClient } from '../protocol/client/nc-client';
import type { Connection } from '../session/state';
import type { BackupRun } from './backup-run';
import { requireNpcServer } from './connection';
import {
  formatGs2File,
  formatNpcFile,
  formatWeaponFile,
  scriptFilename,
  scriptFolder,
  type NpcMetadata,
} from './script-formats';
import { withTimeout } from './timing';

const SCRIPT_CONCURRENCY = 10;
const SCRIPT_TIMEOUT_MS = 30_000;
/** Longer because it includes the NPC's flags, which are slow to fetch when there are many. */
const NPC_METADATA_TIMEOUT_MS = 60_000;

const RIGHTS_FOLDERS = { weapon: 'weapons', class: 'classes', npc: 'npcs' } as const;

export interface ScriptRef {
  readonly kind: ScriptKind;
  readonly name: string;
}

export function listScripts({ weapons, classes, npcs }: ScriptNames): ScriptRef[] {
  const refs = (kind: ScriptKind, names: readonly string[]) =>
    names.map((name) => ({ kind, name }));
  return [...refs('weapon', weapons), ...refs('class', classes), ...refs('npc', npcs)];
}

/**
 * Drop the scripts the account may not read. Requesting one makes the server post "No read
 * rights" in RC chat for all staff. When the rights are unknown, every script is kept.
 */
export async function keepReadableScripts(
  { rc, account }: Connection,
  scripts: ScriptRef[],
): Promise<ScriptRef[]> {
  const rules = await rc.getAccountFolderRightRules(account);
  if (!rules) return scripts;
  return scripts.filter(({ kind, name }) => isScriptReadable(rules, RIGHTS_FOLDERS[kind], name));
}

/** Download scripts into `backupDir`. One that fails is logged and left out. */
export async function exportScripts(
  run: BackupRun,
  scripts: readonly ScriptRef[],
  format: ScriptExportFormat,
  backupDir: string,
): Promise<void> {
  if (scripts.length === 0) return;
  if (!run.connection.nc) {
    log(`[Backup] NPC-Server not connected, leaving out ${scripts.length} scripts`);
    return;
  }

  for (const kind of ['weapon', 'class', 'npc'] as const) {
    await fs.mkdir(path.join(backupDir, scriptFolder(kind, format)), { recursive: true });
  }
  run.report('downloading', `Starting ${scripts.length} scripts...`);

  const queue = [...scripts];
  let failed = 0;
  const worker = async () => {
    while (!run.signal.aborted) {
      const script = queue.shift();
      if (!script) return;
      let description = `${script.kind}: ${script.name}`;
      try {
        await exportScript(run, script, format, backupDir);
      } catch (error) {
        failed++;
        log(`[Backup] Failed to back up ${description}: ${error}`);
        description += ' (failed)';
      }
      run.completedFiles++;
      run.reportDownload(description);
    }
  };
  await Promise.all(Array.from({ length: SCRIPT_CONCURRENCY }, worker));
  log(`[Backup] Scripts done: ${scripts.length - queue.length} requested, ${failed} failed`);
}

async function exportScript(
  run: BackupRun,
  script: ScriptRef,
  format: ScriptExportFormat,
  backupDir: string,
): Promise<void> {
  const content = await fetchScriptFile(run.connection, script, format);
  const folder = path.join(backupDir, scriptFolder(script.kind, format));
  await fs.writeFile(path.join(folder, scriptFilename(script.kind, script.name, format)), content);
  run.totalBytes += Buffer.byteLength(content);
}

async function fetchScriptFile(
  connection: Connection,
  { kind, name }: ScriptRef,
  format: ScriptExportFormat,
): Promise<string> {
  const nc = requireNpcServer(connection);
  const { script, image = '' } = await withTimeout(
    requestScript(nc, kind, name),
    SCRIPT_TIMEOUT_MS,
    `Timeout fetching ${kind} ${name}`,
  );

  if (format === 'gs2') return formatGs2File(kind, { name, script, image });
  if (kind === 'weapon') return formatWeaponFile({ name, image, script });
  if (kind === 'class') return script;
  return formatNpcFile(await fetchNpcMetadata(connection, name), script);
}

function requestScript(
  nc: NCClient,
  kind: ScriptKind,
  name: string,
): Promise<{ script: string; image?: string }> {
  switch (kind) {
    case 'weapon':
      return nc.getWeapon(name);
    case 'class':
      return nc.getClass(name);
    case 'npc':
      return nc.getNpcScript(name);
  }
}

/** Metadata is secondary to the script, so its failure costs detail but never the NPC. */
async function fetchNpcMetadata(connection: Connection, name: string): Promise<NpcMetadata> {
  const nc = requireNpcServer(connection);
  const timeoutMessage = `Timeout fetching metadata of ${name}`;
  try {
    return await withTimeout(
      nc.getFullNpcData(name, true),
      NPC_METADATA_TIMEOUT_MS,
      timeoutMessage,
    );
  } catch (error) {
    log(`[Backup] ${error}, retrying without flags`);
  }
  try {
    return await withTimeout(nc.getFullNpcData(name, false), SCRIPT_TIMEOUT_MS, timeoutMessage);
  } catch (error) {
    log(`[Backup] Saving NPC ${name} without metadata: ${error}`);
  }
  const npc = nc.getNpcList().find((candidate) => candidate.getName() === name);
  return {
    name,
    id: npc?.getId() ?? 0,
    type: npc?.getType() ?? '',
    level: npc?.getLevel(),
    flags: {},
  };
}
