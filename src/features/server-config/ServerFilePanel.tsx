import { useEffect, useState, type ReactNode } from 'react';
import { invoke } from '../../lib/ipc';
import { SnapshotRestoreDialog } from '../backup/SnapshotRestoreDialog';
import type { RemoteDraft } from '../../lib/use-remote-draft';

/** Static class names, because Tailwind only generates classes it finds spelled out. */
export interface PanelAccent {
  iconBox: string;
  icon: string;
  saveButton: string;
}

interface ServerFilePanelProps {
  /** Snapshot area. Also the value of `data-panel`, which custom CSS selects on. */
  area: 'server-options' | 'server-flags' | 'folder-config';
  title: string;
  subtitle: string;
  icon: string;
  accent: PanelAccent;
  file: RemoteDraft<string>;
  /** Monaco language of the snapshot diff. */
  language: string;
  /** The editor. Rendered once the file is loaded. */
  children: (text: string, setText: (text: string) => void) => ReactNode;
}

const TOOL_BUTTON_CLASS =
  'p-2 text-theme-muted hover:text-gray-800 dark:hover:text-gray-200 hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg transition-colors';

/** Frame shared by the panels that edit one server file: load, save, snapshots and errors. */
export function ServerFilePanel({
  area,
  title,
  subtitle,
  icon,
  accent,
  file,
  language,
  children,
}: ServerFilePanelProps) {
  const [isRestoreOpen, setIsRestoreOpen] = useState(false);
  const { draft, setDraft, isModified, isSaving, wasJustSaved, loadError, saveError, load } = file;

  useEffect(() => {
    void load();
  }, [load]);

  const openBackupFolder = async () => {
    const result = await invoke('backup-open-snapshot-folder', { area });
    if (!result.success) console.error('Failed to open the backups folder:', result.error);
  };

  return (
    <div
      data-panel={area}
      className="flex-1 flex flex-col overflow-hidden bg-background-light dark:bg-background-dark"
    >
      <div className="px-4 py-3 border-b border-theme-border flex items-center gap-4 bg-surface-light dark:bg-surface-dark">
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center border ${accent.iconBox}`}
          >
            <span className={`material-icons-round ${accent.icon}`}>{icon}</span>
          </div>
          <div>
            <h2 className="font-semibold text-theme-text">{title}</h2>
            <p className="text-xs text-gray-500 dark:text-slate-500">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {isModified && (
            <span className="text-xs text-warning font-medium flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-warning"></span>
              Modified
            </span>
          )}
          {wasJustSaved && (
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
              <span className="material-icons-round text-sm">check_circle</span>
              Saved
            </span>
          )}

          <button
            onClick={() => setIsRestoreOpen(true)}
            disabled={draft === null}
            className={`${TOOL_BUTTON_CLASS} disabled:opacity-50`}
            title="Restore from backup..."
            data-tutorial={`${area}-restore`}
          >
            <span className="material-icons-round text-lg">history</span>
          </button>
          <button
            onClick={() => void openBackupFolder()}
            className={TOOL_BUTTON_CLASS}
            title={`Open backups folder for ${title}`}
            data-tutorial={`${area}-folder`}
          >
            <span className="material-icons-round text-lg">backup</span>
          </button>
          <button
            onClick={() => void file.save()}
            disabled={!isModified || isSaving}
            className={`px-4 py-2 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 ${accent.saveButton}`}
          >
            <span className={`material-icons-round text-sm ${isSaving ? 'animate-spin' : ''}`}>
              {isSaving ? 'sync' : 'save'}
            </span>
            {isSaving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {saveError && (
        <div className="mx-4 mt-3 px-4 py-3 bg-danger/10 border border-danger/30 rounded-lg flex items-center gap-3">
          <span className="material-icons-round text-danger">error</span>
          <span className="text-sm text-danger">{saveError}</span>
          <button onClick={file.dismissSaveError} className="ml-auto text-danger">
            <span className="material-icons-round text-sm">close</span>
          </button>
        </div>
      )}

      {draft !== null ? (
        children(draft, setDraft)
      ) : (
        <div className="flex-1 flex items-center justify-center">
          {loadError ? (
            <LoadError message={loadError} onRetry={() => void load()} />
          ) : (
            <div className="text-center">
              <span className="material-icons-round text-4xl text-gray-300 dark:text-slate-600 animate-spin">
                sync
              </span>
              <p className="mt-2 text-sm text-gray-500 dark:text-slate-500">
                Loading {title.toLowerCase()}...
              </p>
            </div>
          )}
        </div>
      )}

      <SnapshotRestoreDialog
        isOpen={isRestoreOpen}
        area={area}
        title={title}
        fields={[{ key: 'text', label: title, current: draft ?? '', language }]}
        format="txt"
        extractFields={(content) => ({ text: content })}
        onApply={({ text }) => {
          if (text !== undefined) setDraft(text);
        }}
        onClose={() => setIsRestoreOpen(false)}
      />
    </div>
  );
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="text-center">
      <span className="material-icons-round text-4xl text-danger mb-2 block">error</span>
      <p className="text-sm text-danger mb-4">{message}</p>
      <button
        onClick={onRetry}
        className="px-4 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark"
      >
        Retry
      </button>
    </div>
  );
}
