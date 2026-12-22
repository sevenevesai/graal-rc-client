import React, { useState } from 'react';
import { invoke } from '../../lib/ipc';
import { TextFileDialog } from '../sync/TextFileDialog';

const ICON_BUTTON_CLASS =
  'p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg';

export const AutomationTitle: React.FC = () => (
  <div>
    <h1 className="text-lg font-semibold text-theme-text">Automation</h1>
    <p className="text-sm text-slate-500">
      Shell commands triggered by connection, sync, player, and server events
    </p>
  </div>
);

interface AutomationHeaderProps {
  hasChanges: boolean;
  isSaving: boolean;
  onSave: () => void;
  /** The config file was edited as text. */
  onFileChanged: () => Promise<void>;
}

export const AutomationHeader: React.FC<AutomationHeaderProps> = ({
  hasChanges,
  isSaving,
  onSave,
  onFileChanged,
}) => {
  const [rawConfig, setRawConfig] = useState<string | null>(null);

  const openFile = async (show: (file: { raw: string; path: string }) => void) => {
    const result = await invoke('automation-get-raw-config');
    if (result.success) show(result);
    else console.error('[Automation] Could not open the config file:', result.error);
  };
  const openFolder = () =>
    openFile(({ path }) => {
      void invoke('sync-open-workspace', { path: path.replace(/[\\/][^\\/]+$/, '') });
    });

  return (
    <div className="flex items-center justify-between">
      <AutomationTitle />
      <div className="flex items-center gap-2">
        <button
          onClick={() => void openFolder()}
          className={ICON_BUTTON_CLASS}
          title="Open config folder"
        >
          <span className="material-icons-round text-lg">folder_open</span>
        </button>
        <button
          onClick={() => void openFile(({ raw }) => setRawConfig(raw))}
          className={ICON_BUTTON_CLASS}
          title="Open raw config editor"
        >
          <span className="material-icons-round text-lg">edit_note</span>
        </button>
        <button
          onClick={onSave}
          disabled={!hasChanges || isSaving}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-cyan-500 hover:bg-cyan-600 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
        >
          {isSaving ? 'Saving...' : hasChanges ? 'Save' : 'Saved'}
        </button>
      </div>

      {rawConfig !== null && (
        <TextFileDialog
          fileName="automation-config.json"
          language="json"
          accent="indigo"
          initialContent={rawConfig}
          onSave={async (raw) => {
            const result = await invoke('automation-save-raw-config', { raw });
            if (!result.success) return result.error;
            await onFileChanged();
            return null;
          }}
          onClose={() => setRawConfig(null)}
        />
      )}
    </div>
  );
};
