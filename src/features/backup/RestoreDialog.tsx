import type { ReactNode } from 'react';
import type { RestoreProgress } from '../../../shared/backup';
import { ModalBackdrop } from '../../components/ModalBackdrop';
import {
  DialogBody,
  DialogButton,
  DialogFooter,
  LargeSpinner,
  PhaseMessage,
} from './RestoreDialogParts';
import { useArchiveRestore, type RestoreOperations } from './use-archive-restore';

export interface ArchivePreviewProps<Archive, Selection> {
  archive: Archive;
  archiveName: string;
  onBack: () => void;
  onRestore: (selection: Selection) => void;
}

interface RestoreDialogProps<Archive, Selection, Results> {
  title: string;
  icon: string;
  /** What kind of archive to choose. */
  instructions: string;
  operations: RestoreOperations<Archive, Selection, Results>;
  /** Lets the user select what to restore. Brings its own body and footer. */
  renderPreview: (props: ArchivePreviewProps<Archive, Selection>) => ReactNode;
  renderResults: (results: Results) => ReactNode;
  onClose: () => void;
  onRestored?: () => void;
}

/** The frame and steps that restoring scripts and restoring files have in common. */
export function RestoreDialog<Archive, Selection, Results>(
  props: RestoreDialogProps<Archive, Selection, Results>,
) {
  const { operations, onClose } = props;
  const { state, chooseArchive, chooseAgain, restore } = useArchiveRestore(operations);
  const isRestoring = state.phase === 'restoring';

  const cancelRestore = () => {
    void operations.cancel();
    onClose();
  };
  const finish = () => {
    props.onRestored?.();
    onClose();
  };
  const closeUnlessRestoring = () => {
    if (!isRestoring) onClose();
  };

  const renderPhase = () => {
    switch (state.phase) {
      case 'select':
        return (
          <ChooseArchive
            icon={props.icon}
            instructions={props.instructions}
            onChoose={chooseArchive}
            onCancel={onClose}
          />
        );
      case 'reading':
        return (
          <DialogBody>
            <PhaseMessage icon={<LargeSpinner />} text="Reading archive...">
              <p className="text-sm text-gray-500 truncate max-w-full">
                {fileName(state.archivePath)}
              </p>
            </PhaseMessage>
          </DialogBody>
        );
      case 'preview':
        return props.renderPreview({
          archive: state.archive,
          archiveName: fileName(state.archivePath),
          onBack: chooseAgain,
          onRestore: (selection) => void restore(state.archivePath, selection),
        });
      case 'restoring':
        return <UploadProgress progress={state.progress} onCancel={cancelRestore} />;
      case 'complete':
        return (
          <>
            <DialogBody>{props.renderResults(state.results)}</DialogBody>
            <DialogFooter>
              <DialogButton label="Done" isPrimary onClick={finish} />
            </DialogFooter>
          </>
        );
      case 'failed':
        return <Failure title={state.title} message={state.message} onClose={onClose} />;
    }
  };

  return (
    <ModalBackdrop onBackdropClick={closeUnlessRestoring}>
      <div className="bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl w-full max-w-3xl mx-4 max-h-[85vh] flex flex-col">
        <div className="px-6 py-4 border-b border-theme-border flex items-center justify-between">
          <h3 className="text-lg font-semibold text-theme-text">{props.title}</h3>
          {!isRestoring && (
            <button
              onClick={onClose}
              title="Close"
              className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            >
              <span className="material-icons-round text-xl">close</span>
            </button>
          )}
        </div>
        {renderPhase()}
      </div>
    </ModalBackdrop>
  );
}

function ChooseArchive(props: {
  icon: string;
  instructions: string;
  onChoose: () => void;
  onCancel: () => void;
}) {
  return (
    <>
      <DialogBody>
        <div className="flex flex-col items-center justify-center py-12">
          <div className="text-center mb-6">
            <span className="material-icons-round text-6xl text-gray-400 dark:text-gray-500 mb-4">
              {props.icon}
            </span>
            <h4 className="text-lg font-medium text-theme-text mb-2">Select Backup Archive</h4>
            <p className="text-sm text-theme-muted max-w-md">{props.instructions}</p>
          </div>
          <button
            onClick={props.onChoose}
            className="px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors flex items-center gap-2"
          >
            <span className="material-icons-round text-xl">folder</span>
            Browse for Archive
          </button>
        </div>
      </DialogBody>
      <DialogFooter>
        <DialogButton label="Cancel" onClick={props.onCancel} />
      </DialogFooter>
    </>
  );
}

function UploadProgress(props: { progress: RestoreProgress; onCancel: () => void }) {
  const { message, current = 0, total = 0 } = props.progress;
  return (
    <>
      <DialogBody>
        <PhaseMessage icon={<LargeSpinner />} text={message}>
          {total > 0 && (
            <div className="w-64">
              <div className="h-2 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${(current / total) * 100}%` }}
                />
              </div>
              <p className="text-xs text-theme-muted text-center mt-1">
                {current} / {total}
              </p>
            </div>
          )}
        </PhaseMessage>
      </DialogBody>
      <DialogFooter>
        <button
          onClick={props.onCancel}
          className="px-4 py-2 text-sm text-danger hover:bg-danger/10 rounded-lg transition-colors"
        >
          Cancel
        </button>
      </DialogFooter>
    </>
  );
}

function Failure(props: { title: string; message: string; onClose: () => void }) {
  return (
    <>
      <DialogBody>
        <div className="flex flex-col items-center justify-center py-12">
          <div className="w-16 h-16 rounded-full bg-danger/15 flex items-center justify-center mb-4">
            <span className="material-icons-round text-4xl text-danger">close</span>
          </div>
          <h4 className="text-lg font-medium text-theme-text mb-2">{props.title}</h4>
          <p className="text-sm text-danger text-center max-w-md whitespace-pre-wrap">
            {props.message}
          </p>
        </div>
      </DialogBody>
      <DialogFooter>
        <DialogButton label="Close" isPrimary onClick={props.onClose} />
      </DialogFooter>
    </>
  );
}

function fileName(path: string): string {
  return path.split(/[/\\]/).at(-1) ?? path;
}
