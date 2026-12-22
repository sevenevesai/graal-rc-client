import type { NoAccessScript, ScriptsConfig, ScriptType } from '../../../shared/sync';
import { isScriptReadable, type FolderRightRule } from '../../protocol/client/folder-rights';

/**
 * Split a server list into scripts to request and scripts this account cannot read. Requesting an
 * unreadable script makes the server post "No read rights" in RC chat for all staff, so both known
 * sources are applied first: the account's folder rights, and denials the server already gave.
 */
export function partitionByReadAccess(
  type: ScriptType,
  names: readonly string[],
  known: {
    readonly denied: readonly string[];
    /** Null when the rights are unknown or the user turned the filter off. */
    readonly rules: FolderRightRule[] | null;
  },
): { readable: string[]; noAccess: NoAccessScript[] } {
  const denied = new Set(known.denied);
  const readable: string[] = [];
  const noAccess: NoAccessScript[] = [];
  for (const name of names) {
    if (denied.has(name)) noAccess.push({ type, name, source: 'server' });
    else if (known.rules && !isScriptReadable(known.rules, type, name)) {
      noAccess.push({ type, name, source: 'rights' });
    } else readable.push(name);
  }
  return { readable, noAccess };
}

export function deniedScripts(
  config: ScriptsConfig,
  account: string,
  type: ScriptType,
): readonly string[] {
  return config.noReadAccess?.account === account ? config.noReadAccess[type] : [];
}

/** Record a denial in the config, so that later syncs do not repeat the request. */
export function rememberDenied(
  config: ScriptsConfig,
  account: string,
  type: ScriptType,
  name: string,
): void {
  if (config.noReadAccess?.account !== account) {
    config.noReadAccess = { account, weapons: [], classes: [], npcs: [] };
  }
  const names = config.noReadAccess[type];
  if (!names.includes(name)) names.push(name);
}
