import { useState, type ReactNode } from 'react';
import type { ScriptKind } from '../../../shared/scripts';
import { ScriptConflictDialog } from '../../features/scripts/ScriptConflictDialog';
import { useStableCallback } from '../../lib/use-stable-callback';
import { isSameScript } from './script-compare';
import { loadScript } from './script-requests';
import type { ScriptTab } from './script-tabs';

interface Conflict {
  readonly scriptName: string;
  readonly serverScript: string;
  readonly userScript: string;
  readonly answer: (overwrite: boolean) => void;
}

/**
 * Guards a save against overwriting someone else's change. `mayOverwrite` compares the server's
 * copy with the tab's baseline, never with the live text: every edited script differs from that.
 */
export function useScriptConflict() {
  const [conflict, setConflict] = useState<Conflict | null>(null);

  const mayOverwrite = useStableCallback(
    async (kind: ScriptKind, tab: ScriptTab, userScript: string): Promise<boolean> => {
      if (tab.serverScript === undefined) return true;

      const current = await loadScript(kind, tab.name);
      if (!current.success) {
        // A script that was deleted or cannot be read must still be savable.
        console.warn(`Saving "${tab.name}" without a conflict check: ${current.error}`);
        return true;
      }
      if (isSameScript(current.script, tab.serverScript)) return true;

      return new Promise<boolean>((resolve) => {
        setConflict({
          scriptName: tab.name,
          serverScript: current.script,
          userScript,
          answer: (overwrite) => {
            setConflict(null);
            resolve(overwrite);
          },
        });
      });
    },
  );

  const cancel = useStableCallback(() => conflict?.answer(false));

  const dialog: ReactNode = conflict && (
    <ScriptConflictDialog
      isOpen
      scriptName={conflict.scriptName}
      serverScript={conflict.serverScript}
      userScript={conflict.userScript}
      onOverwrite={() => conflict.answer(true)}
      onCancel={cancel}
    />
  );
  return { mayOverwrite, cancel, dialog };
}
