import type {
  ParsedNpc,
  ParsedScript,
  RestorePhase,
  RestoreProgress,
  ScriptArchive,
  ScriptCounts,
  ScriptGroup,
  ScriptRestoreRequest,
  ScriptRestoreResults,
} from '../../shared/backup';
import { log } from '../logger';
import type { Connection } from '../session/state';
import { requireNpcServer } from './connection';
import { readScriptArchive } from './script-archive';
import { CONTROL_NPC_ID, FIRST_NPC_ID } from './script-formats';
import { delay } from './timing';

const UPLOAD_SPACING_MS = 100;
/** NPCs take the server longer to process than other scripts. */
const NPC_SPACING_MS = 200;
/** The server needs a moment to create an NPC, and another to announce it back with its id. */
const NPC_CREATION_WAIT_MS = 500;
const NPC_ANNOUNCEMENT_WAIT_MS = 500;

const NEW_NPC_LEVEL = 'onlinestartlocal.nw';
const NEW_NPC_POSITION = 30;

const LABELS: Record<ScriptGroup, string> = { weapons: 'weapon', classes: 'class', npcs: 'NPC' };

/** Upload the selected scripts of a backup archive. Failures are counted, not thrown. */
export async function restoreScripts(
  connection: Connection,
  request: ScriptRestoreRequest,
  options: { signal: AbortSignal; onProgress: (progress: RestoreProgress) => void },
): Promise<ScriptRestoreResults> {
  const archive = readScriptArchive(request.archivePath);
  const restore = new ScriptRestore(connection, request, options);
  return restore.run(archive);
}

class ScriptRestore {
  private readonly results = {
    success: emptyCounts(),
    skipped: emptyCounts(),
    failed: emptyCounts(),
    errors: [] as string[],
  };
  private current = 0;
  private readonly total: number;

  constructor(
    private readonly connection: Connection,
    private readonly request: ScriptRestoreRequest,
    private readonly options: {
      signal: AbortSignal;
      onProgress: (progress: RestoreProgress) => void;
    },
  ) {
    const { weapons, classes, npcs } = request.selected;
    this.total = weapons.length + classes.length + npcs.length;
  }

  async run(archive: ScriptArchive): Promise<ScriptRestoreResults> {
    const nc = requireNpcServer(this.connection);
    log(`[Restore] Restoring ${this.total} scripts from ${this.request.archivePath}`);
    // Read before the first upload, so scripts restored here don't count as existing.
    const existingWeapons = new Set(await nc.getWeaponList());
    const existingClasses = new Set(nc.getClassList());
    const existingNpcs = new Set(nc.getNpcList().map((npc) => npc.getName()));

    await this.restoreGroup('weapons', archive.weapons, existingWeapons, async (weapon) => {
      const { name, image, script } = weapon;
      // Replaces an existing weapon as well, and makes the client reload its weapon list.
      requireNpcServer(this.connection).createWeapon(name, image, script);
      await delay(UPLOAD_SPACING_MS);
    });
    await this.restoreGroup('classes', archive.classes, existingClasses, async (script) => {
      requireNpcServer(this.connection).updateClassScript(script.name, script.script);
      await delay(UPLOAD_SPACING_MS);
    });
    await this.restoreGroup('npcs', archive.npcs, existingNpcs, async (npc) => {
      try {
        await this.restoreNpc(npc, existingNpcs.has(npc.name));
      } finally {
        await delay(NPC_SPACING_MS);
      }
    });

    if (this.options.signal.aborted) this.report('cancelled', 'Restore cancelled');
    else this.report('complete', 'Restore complete');
    log(`[Restore] Finished: ${JSON.stringify({ ...this.results, errors: undefined })}`);
    return this.results;
  }

  private async restoreGroup<T extends ParsedScript>(
    group: ScriptGroup,
    scripts: readonly T[],
    existing: ReadonlySet<string>,
    upload: (script: T) => Promise<void>,
  ): Promise<void> {
    const selected = new Set(this.request.selected[group]);
    for (const script of scripts) {
      if (this.options.signal.aborted) return;
      if (!script.isValid || !selected.has(script.name)) continue;

      this.current++;
      this.report('uploading', `Uploading ${LABELS[group]}: ${script.name}`, this.current);
      if (existing.has(script.name) && !this.request.overwriteExisting) {
        this.results.skipped[group]++;
        continue;
      }
      try {
        await upload(script);
        this.results.success[group]++;
      } catch (error) {
        this.results.failed[group]++;
        this.addError(group, script.name, error);
      }
    }
  }

  private async restoreNpc(npc: ParsedNpc, exists: boolean): Promise<void> {
    if (!exists) {
      const isFreeId = npc.id >= FIRST_NPC_ID && npc.id !== CONTROL_NPC_ID;
      requireNpcServer(this.connection).createNpc(
        npc.name,
        npc.level || npc.startLevel || NEW_NPC_LEVEL,
        parseFloat(npc.x || npc.startX) || NEW_NPC_POSITION,
        parseFloat(npc.y || npc.startY) || NEW_NPC_POSITION,
        isFreeId ? npc.id : -1,
        npc.type,
        npc.scripter,
      );
      await delay(NPC_CREATION_WAIT_MS);
    }
    if (!npc.script) return;
    if (!exists) await delay(NPC_ANNOUNCEMENT_WAIT_MS);
    try {
      requireNpcServer(this.connection).updateNpcScript(npc.name, npc.script);
    } catch (error) {
      // The NPC itself was restored, so this is reported without counting it as failed.
      this.addError('npcs', npc.name, `Script update failed - ${error}`);
    }
  }

  private addError(group: ScriptGroup, name: string, error: unknown): void {
    const message = `${LABELS[group]} ${name}: ${error}`;
    this.results.errors.push(message);
    log(`[Restore] Failed ${message}`);
  }

  private report(phase: RestorePhase, message: string, current?: number): void {
    const total = current === undefined ? undefined : this.total;
    this.options.onProgress({ phase, message, current, total });
  }
}

function emptyCounts(): ScriptCounts {
  return { weapons: 0, classes: 0, npcs: 0 };
}
