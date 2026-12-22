import { useEffect, useState } from 'react';
import type { SnapshotArea } from '../../../shared/backup';
import { ModalBackdrop } from '../../components/ModalBackdrop';
import { useStableCallback } from '../../lib/use-stable-callback';
import { SnapshotDiffEditor } from './SnapshotDiffEditor';
import { SnapshotList } from './SnapshotList';
import { useSnapshots } from './use-snapshots';

/** One text a panel can save, compared with the same text in a snapshot. */
export interface RestoreField {
  key: string;
  label: string;
  current: string;
  /** Monaco language; defaults to the snapshot's format. */
  language?: string;
}

interface SnapshotRestoreDialogProps {
  isOpen: boolean;
  area: SnapshotArea;
  /** The account, for player props. */
  entity?: string;
  title: string;
  /** Shown as tabs when there are several. */
  fields: RestoreField[];
  format: 'txt' | 'json';
  /** Turns a snapshot file into the text of each field. */
  extractFields: (content: string) => Record<string, string>;
  /** Receives the edited snapshot. The panel saves it, so a restore takes the normal save path. */
  onApply: (perField: Record<string, string>) => void;
  onClose: () => void;
}

/**
 * Compare a panel's text with its automatic snapshots, take over all or part of one by editing it,
 * and load the outcome into the panel.
 */
export function SnapshotRestoreDialog({ isOpen, ...props }: SnapshotRestoreDialogProps) {
  // Mounted only while open, so every visit starts with a fresh list.
  return isOpen ? <OpenDialog {...props} /> : null;
}

function OpenDialog(props: Omit<SnapshotRestoreDialogProps, 'isOpen'>) {
  const { area, entity, title, fields, format, extractFields, onApply, onClose } = props;
  const snapshots = useSnapshots(area, entity, format);
  const { content, isReading } = snapshots;
  const [activeKey, setActiveKey] = useState(fields[0].key);
  const [edited, setEdited] = useState<Record<string, string>>({});
  const [extractError, setExtractError] = useState<string | null>(null);

  const loadFields = useStableCallback((snapshot: string) => {
    try {
      setEdited(extractFields(snapshot));
      setExtractError(null);
    } catch (error) {
      setExtractError(`Snapshot decode failed: ${error}`);
    }
  });
  useEffect(() => {
    if (content) loadFields(content.text);
  }, [content, loadFields]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  const error = snapshots.readError ?? extractError;
  const activeField = fields.find((field) => field.key === activeKey) ?? fields[0];
  const setActiveText = (text: string) => setEdited((all) => ({ ...all, [activeField.key]: text }));
  const revertActiveField = () => {
    if (content) setActiveText(extractFields(content.text)[activeField.key] ?? '');
  };

  return (
    <ModalBackdrop
      onBackdropClick={onClose}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-6"
    >
      <div className="bg-background-light dark:bg-background-dark rounded-xl shadow-2xl w-full h-full max-w-[1600px] max-h-[1000px] flex flex-col overflow-hidden border border-theme-border">
        <DialogHeader title={title} onClose={onClose} />
        <div className="flex-1 flex overflow-hidden">
          <SnapshotList
            listing={snapshots.listing}
            error={snapshots.listError}
            selection={snapshots.selection}
            onSelect={snapshots.select}
          />
          <div className="flex-1 flex flex-col min-w-0">
            {fields.length > 1 && (
              <FieldTabs fields={fields} activeKey={activeField.key} onSelect={setActiveKey} />
            )}
            <ColumnHeaders onRevert={content === null || error ? null : revertActiveField} />
            <div className="flex-1 relative">
              <SnapshotDiffEditor
                current={activeField.current}
                // Without a snapshot both sides are equal; an empty text would show up as a
                // removal of every line.
                edited={edited[activeField.key] ?? activeField.current}
                language={activeField.language ?? (format === 'json' ? 'json' : 'plaintext')}
                onEdit={setActiveText}
              />
              <DiffStatus
                error={error}
                hasSnapshot={content !== null}
                isLoading={isReading || (!snapshots.listing && !snapshots.listError)}
              />
            </div>
          </div>
        </div>
        <DialogFooter
          canApply={content !== null && !isReading && !error}
          onCancel={onClose}
          onApply={() => {
            onApply(edited);
            onClose();
          }}
        />
      </div>
    </ModalBackdrop>
  );
}

function DialogHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="px-5 py-3 border-b border-theme-border flex items-center gap-3 bg-surface-light dark:bg-surface-dark">
      <span className="material-icons-round text-info">history</span>
      <div className="flex-1 min-w-0">
        <h2 className="font-semibold text-theme-text truncate">
          Restore from backup &mdash; {title}
        </h2>
        <p className="text-xs text-gray-500 dark:text-slate-500">
          Pick a snapshot, edit the right pane to cherry-pick what you want, then load into the
          panel for review before saving.
        </p>
      </div>
      <button
        onClick={onClose}
        className="p-2 text-theme-muted hover:text-gray-800 dark:hover:text-gray-200 hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg transition-colors"
        title="Close (Esc)"
      >
        <span className="material-icons-round">close</span>
      </button>
    </div>
  );
}

function FieldTabs(props: {
  fields: readonly RestoreField[];
  activeKey: string;
  onSelect: (key: string) => void;
}) {
  return (
    <div className="px-3 pt-2 border-b border-theme-border flex items-end gap-1 bg-surface-light dark:bg-surface-dark">
      {props.fields.map(({ key, label }) => (
        <button
          key={key}
          onClick={() => props.onSelect(key)}
          className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
            props.activeKey === key
              ? 'bg-background-light dark:bg-background-dark text-info border-t border-x border-theme-border -mb-px'
              : 'text-theme-muted hover:text-gray-700 dark:hover:text-slate-300'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** `onRevert` is null while there is nothing to revert to. */
function ColumnHeaders({ onRevert }: { onRevert: (() => void) | null }) {
  return (
    <div className="px-3 py-2 border-b border-theme-border grid grid-cols-2 gap-3 text-xs font-medium text-theme-muted bg-surface-light dark:bg-surface-dark/50">
      <div>
        <span className="material-icons-round text-sm align-middle mr-1">computer</span>
        Current (read-only)
      </div>
      <div className="flex items-center justify-between">
        <span>
          <span className="material-icons-round text-sm align-middle mr-1">edit</span>
          Snapshot (editable &mdash; cherry-pick here)
        </span>
        {onRevert && (
          <button
            onClick={onRevert}
            className="px-2 py-0.5 text-xs hover:text-gray-800 dark:hover:text-slate-200 hover:bg-hover-light dark:hover:bg-hover-dark rounded"
            title="Discard edits, revert this tab to the raw snapshot value"
          >
            Revert tab
          </button>
        )}
      </div>
    </div>
  );
}

/** Covers the editor until there is a snapshot to show. */
function DiffStatus(props: { error: string | null; hasSnapshot: boolean; isLoading: boolean }) {
  if (props.error) {
    return (
      <div className="absolute inset-0 flex items-center justify-center p-6 bg-white/85 dark:bg-slate-900/85 pointer-events-none">
        <div className="px-4 py-3 bg-danger/10 border border-danger/30 rounded text-sm text-danger max-w-md pointer-events-auto">
          {props.error}
        </div>
      </div>
    );
  }
  if (props.hasSnapshot) {
    if (!props.isLoading) return null;
    return (
      <div className="absolute top-2 right-2 px-2 py-1 bg-white/90 dark:bg-slate-800/90 border border-theme-border rounded text-xs text-theme-muted flex items-center gap-1.5 shadow">
        <span className="material-icons-round text-sm animate-spin">sync</span>
        Loading…
      </div>
    );
  }
  return (
    <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-gray-500 dark:text-slate-500 bg-white/85 dark:bg-slate-900/85 pointer-events-none">
      {props.isLoading && <span className="material-icons-round text-base animate-spin">sync</span>}
      {props.isLoading ? 'Loading snapshot…' : 'Select a snapshot from the left to compare.'}
    </div>
  );
}

function DialogFooter(props: { canApply: boolean; onCancel: () => void; onApply: () => void }) {
  return (
    <div className="px-5 py-3 border-t border-theme-border flex items-center gap-3 bg-surface-light dark:bg-surface-dark">
      <div className="text-xs text-gray-500 dark:text-slate-500 flex-1">
        &quot;Load into panel&quot; replaces the panel&apos;s working buffer with the right pane.
        Nothing is sent to the server until you click Save in the panel.
      </div>
      <button
        onClick={props.onCancel}
        className="px-4 py-2 text-sm font-medium text-theme-text bg-white dark:bg-slate-700 border border-input-light dark:border-input-dark rounded-lg hover:bg-gray-50 dark:hover:bg-slate-600 transition-colors"
      >
        Cancel
      </button>
      <button
        onClick={props.onApply}
        disabled={!props.canApply}
        className="px-4 py-2 text-sm font-medium text-white bg-info hover:opacity-90 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
      >
        <span className="material-icons-round text-sm">file_download</span>
        Load into panel
      </button>
    </div>
  );
}
