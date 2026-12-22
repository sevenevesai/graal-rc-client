import { useEffect, useState } from 'react';
import type { ScriptKind } from '../../../shared/scripts';
import type { ScriptSaveResult } from '../../features/scripts/ScriptSaveToast';
import { RC_CHAT } from '../../features/chat/channel-messages';
import { onEvent } from '../../lib/ipc';
import { useStableCallback } from '../../lib/use-stable-callback';
import { SaveResultTracker, type SaveOutcome } from './save-result-tracker';

/** Toasts about script saves: compiler results read from RC chat, and saves that never got out. */
export function useSaveResults(showCompilerResults: boolean) {
  const [toasts, setToasts] = useState<ScriptSaveResult[]>([]);

  const addToast = useStableCallback((outcome: SaveOutcome) => {
    const toast = { ...outcome, id: crypto.randomUUID(), timestamp: new Date() };
    setToasts((prev) => [...prev, toast]);
  });
  const reportCompilerResult = useStableCallback((outcome: SaveOutcome) => {
    if (showCompilerResults) addToast(outcome);
  });
  const [tracker] = useState(() => new SaveResultTracker(reportCompilerResult));

  useEffect(() => {
    const unsubscribe = onEvent('rc-chat', ({ source, channel, message }) => {
      if (source === 'RC' && channel === RC_CHAT) tracker.handleRcChat(message);
    });
    return () => {
      unsubscribe();
      tracker.reset();
    };
  }, [tracker]);

  return {
    toasts,
    tracker,
    dismiss: useStableCallback((id: string) =>
      setToasts((prev) => prev.filter((toast) => toast.id !== id)),
    ),
    dismissAll: useStableCallback(() => setToasts([])),
    /** Shown even with compiler toasts switched off: the user's work is not on the server. */
    reportFailure: useStableCallback((kind: ScriptKind, name: string, message: string) =>
      addToast({
        scriptName: name,
        scriptType: kind,
        success: false,
        message,
        errors: [message],
      }),
    ),
  };
}

export type SaveResults = ReturnType<typeof useSaveResults>;
