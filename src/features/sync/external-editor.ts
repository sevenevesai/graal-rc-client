import { invoke } from '../../lib/ipc';
import { EXTERNAL_EDITORS, loadSettings } from '../settings/app-settings';

interface ExternalEditor {
  readonly label: string;
  open(folder: string): Promise<void>;
}

/** The editor picked in the settings, or null when there is none. */
export function getExternalEditor(): ExternalEditor | null {
  const { externalEditor: editor, externalEditorPath: customCommand } = loadSettings();
  if (!editor || (editor === 'custom' && !customCommand)) return null;
  const label = EXTERNAL_EDITORS.find((candidate) => candidate.id === editor)?.label;
  return {
    label: editor === 'custom' ? customCommand : (label ?? editor),
    async open(path) {
      const result = await invoke('sync-open-in-editor', { path, editor, customCommand });
      if (!result.success) console.error('[Sync] Could not open the editor:', result.error);
    },
  };
}
