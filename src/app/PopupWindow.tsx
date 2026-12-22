import { useEffect, useRef, useState } from 'react';
import type { ScriptKind } from '../../shared/scripts';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ScriptEditorPanel } from '../features/scripts/ScriptEditorPanel';
import { SCRIPT_KINDS } from '../features/scripts/script-kinds';
import { invoke } from '../lib/ipc';
import { scriptLabel } from './scripts/script-label';
import { loadScript, saveScript, type LoadedScript } from './scripts/script-requests';
import { TitleBar } from './TitleBar';

interface PopupWindowProps {
  readonly type: ScriptKind;
  readonly name: string;
  readonly popupId: string;
}

/** A script in a window of its own, which can be docked back into the main window. */
export function PopupWindow({ type, name, popupId }: PopupWindowProps) {
  const [loaded, setLoaded] = useState<LoadedScript | null>(null);
  const [text, setText] = useState('');
  const [isModified, setIsModified] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const label = scriptLabel(type, name);
  const { icon, color } = SCRIPT_KINDS[type];

  useEffect(() => {
    document.title = label;
  }, [label]);

  useEffect(() => {
    let isCurrent = true;
    void loadScript(type, name).then((result) => {
      if (!isCurrent) return;
      if (!result.success) {
        setError(result.error);
        return;
      }
      setLoaded(result);
      setText(result.script);
    });
    return () => {
      isCurrent = false;
    };
  }, [type, name]);

  const edit = (script: string) => {
    setText(script);
    setIsModified(script !== loaded?.script);
  };

  const save = async (script: string, newImage?: string): Promise<boolean> => {
    const saved = { script, image: newImage ?? loaded?.image ?? '' };
    setIsSaving(true);
    const result = await saveScript(type, name, saved);
    setIsSaving(false);
    setError(result.success ? null : `Could not save: ${result.error}`);
    if (!result.success) return false;
    setLoaded(saved);
    setIsModified(false);
    return true;
  };

  const dockBack = ({ script: serverScript, image }: LoadedScript) =>
    invoke('dock-popup-to-main', { popupId, type, name, script: text, serverScript, image });

  const closeGuard = useCloseGuard(isModified);

  return (
    <div className="h-screen flex flex-col bg-surface-light dark:bg-surface-dark">
      <TitleBar showMaximize transparent={false} title={isModified ? `${label} *` : label} />

      <div className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700 mt-8">
        <span className={`material-icons-round text-lg ${color}`}>{icon}</span>
        <span className="font-medium text-gray-800 dark:text-slate-200">{name}</span>
        {loaded && (
          <button
            onClick={() => void dockBack(loaded)}
            className="p-1 rounded hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-500 dark:text-slate-400 hover:text-primary transition-colors"
            title="Return to main window"
          >
            <span className="material-icons-round text-lg rotate-180">open_in_new</span>
          </button>
        )}
        {isModified && <span className="text-xs text-amber-500">(unsaved)</span>}
        {isSaving && (
          <span className="text-xs text-blue-500 flex items-center gap-1">
            <span className="material-icons-round text-sm animate-spin">refresh</span>
            Saving...
          </span>
        )}
        {loaded && error && <span className="text-xs text-danger truncate">{error}</span>}
      </div>

      <div className="flex-1 overflow-hidden">
        {loaded ? (
          <ScriptEditorPanel
            scriptName={name}
            scriptType={type}
            initialScript={text}
            originalScript={loaded.script}
            weaponImage={loaded.image}
            onSave={save}
            onChange={edit}
          />
        ) : (
          <LoadStatus error={error} />
        )}
      </div>

      <ConfirmDialog
        isOpen={closeGuard.isAsking}
        title="Unsaved Changes"
        message={`Close "${name}" without saving?`}
        confirmText="Close"
        danger
        onConfirm={closeGuard.discard}
        onCancel={closeGuard.keepOpen}
      />
    </div>
  );
}

/** Asks before the window closes with unsaved edits, whichever way it is closed. */
function useCloseGuard(hasUnsavedEdits: boolean) {
  const [isAsking, setIsAsking] = useState(false);
  const isDiscarding = useRef(false);

  useEffect(() => {
    if (!hasUnsavedEdits) return;
    const guard = (event: BeforeUnloadEvent) => {
      if (isDiscarding.current) return;
      // Electron shows no dialog of its own for this: it just leaves the window open.
      event.preventDefault();
      setIsAsking(true);
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [hasUnsavedEdits]);

  return {
    isAsking,
    keepOpen: () => setIsAsking(false),
    discard: () => {
      isDiscarding.current = true;
      window.close();
    },
  };
}

function LoadStatus({ error }: { error: string | null }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 h-full ${
        error ? 'text-red-500' : 'text-gray-500 dark:text-slate-400'
      }`}
    >
      <span className={`material-icons-round text-4xl ${error ? '' : 'text-primary animate-spin'}`}>
        {error ? 'error' : 'refresh'}
      </span>
      <span>{error ?? 'Loading script...'}</span>
    </div>
  );
}
