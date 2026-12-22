import type { ScriptKind } from '../../../shared/scripts';
import { SCRIPT_KINDS } from '../../features/scripts/script-kinds';

/** How a script is named in tabs, window titles and prompts. */
export function scriptLabel(kind: ScriptKind, name: string): string {
  return `${SCRIPT_KINDS[kind].label}: ${name}`;
}
