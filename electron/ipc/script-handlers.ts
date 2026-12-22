import type { NpcFlags } from '../protocol/client/npc-flags';
import type { ScriptKind } from '../../shared/scripts';
import { fireHook } from '../session/workspace';
import { defineHandlers } from './define-handlers';
import { withNpcServer } from './results';

function reportSaved(type: ScriptKind, name: string): void {
  fireHook('onScriptSaved', { GRAAL_SCRIPT_TYPE: type, GRAAL_SCRIPT_NAME: name });
}

export const scriptHandlers = defineHandlers({
  'get-weapon-list': () => withNpcServer(async (nc) => ({ weapons: await nc.getWeaponList() })),
  'get-class-list': () => withNpcServer((nc) => ({ classes: nc.getClassList() })),
  'get-npc-list': () =>
    withNpcServer((nc) => ({
      npcs: nc.getNpcList().map((npc) => ({
        id: npc.getId(),
        name: npc.getName(),
        type: npc.getType(),
        level: npc.getLevel(),
      })),
    })),

  'get-weapon': ({ name }: { name: string }) => withNpcServer((nc) => nc.getWeapon(name)),
  'get-class': ({ name }: { name: string }) => withNpcServer((nc) => nc.getClass(name)),
  'get-npc-script': ({ name }: { name: string }) => withNpcServer((nc) => nc.getNpcScript(name)),

  'save-weapon': ({ name, image, script }: { name: string; image?: string; script: string }) =>
    withNpcServer((nc) => {
      nc.updateWeaponScript(name, image ?? '', script);
      reportSaved('weapon', name);
    }),
  'save-class': ({ name, script }: { name: string; script: string }) =>
    withNpcServer((nc) => {
      nc.updateClassScript(name, script);
      reportSaved('class', name);
    }),
  'save-npc-script': ({ name, script }: { name: string; script: string }) =>
    withNpcServer((nc) => {
      nc.updateNpcScript(name, script);
      reportSaved('npc', name);
    }),

  'create-weapon': ({ name, image, script }: { name: string; image?: string; script?: string }) =>
    withNpcServer((nc) => nc.createWeapon(name, image ?? '', script ?? '')),
  // The protocol has no separate "create" for classes: saving an unknown name creates it.
  'create-class': ({ name, script }: { name: string; script?: string }) =>
    withNpcServer((nc) => nc.updateClassScript(name, script ?? '')),
  'create-npc': (npc: {
    name: string;
    level?: string;
    x?: number;
    y?: number;
    id?: number;
    type?: string;
    scripter?: string;
  }) =>
    withNpcServer((nc) =>
      nc.createNpc(
        npc.name,
        npc.level || 'onlinestartlocal.nw',
        npc.x ?? 30,
        npc.y ?? 30,
        npc.id ?? -1,
        npc.type || 'OBJECT',
        npc.scripter ?? '',
      ),
    ),
  'get-next-npc-id': () => withNpcServer((nc) => ({ nextId: nc.getNextNpcId() })),

  'delete-weapon': ({ name }: { name: string }) => withNpcServer((nc) => nc.deleteWeapon(name)),
  'delete-class': ({ name }: { name: string }) => withNpcServer((nc) => nc.deleteClass(name)),
  'delete-npc': ({ name }: { name: string }) => withNpcServer((nc) => nc.deleteNpc(name)),

  'reset-npc': ({ name }: { name: string }) => withNpcServer((nc) => nc.resetNpc(name)),
  'get-npc-flags': ({ name }: { name: string }) =>
    withNpcServer(async (nc) => ({ flags: await nc.getNpcFlags(name) })),
  'set-npc-flags': ({ name, flags }: { name: string; flags: NpcFlags }) =>
    withNpcServer((nc) => nc.setNpcFlags(name, flags)),
});
