import type { ScriptKind } from '../../../shared/scripts';
import { invoke } from '../../lib/ipc';

export interface LoadedScript {
  readonly script: string;
  /** Weapon icon; empty for other kinds. */
  readonly image: string;
}

type Failed = { readonly success: false; readonly error: string };

export async function loadScript(
  kind: ScriptKind,
  name: string,
): Promise<({ readonly success: true } & LoadedScript) | Failed> {
  if (kind === 'weapon') {
    const result = await invoke('get-weapon', { name });
    if (!result.success) return result;
    return { success: true, script: result.script ?? '', image: result.image ?? '' };
  }
  const result = await (kind === 'class'
    ? invoke('get-class', { name })
    : invoke('get-npc-script', { name }));
  if (!result.success) return result;
  return { success: true, script: result.script ?? '', image: '' };
}

/** Resolves once the server has been sent the script; compiler errors arrive later, in RC chat. */
export function saveScript(
  kind: ScriptKind,
  name: string,
  { script, image }: LoadedScript,
): Promise<{ success: true } | Failed> {
  switch (kind) {
    case 'weapon':
      return invoke('save-weapon', { name, image, script });
    case 'class':
      return invoke('save-class', { name, script });
    case 'npc':
      return invoke('save-npc-script', { name, script });
  }
}
