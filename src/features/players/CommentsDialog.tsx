import { useEffect } from 'react';
import { ModalBackdrop } from '../../components/ModalBackdrop';
import { PlainTextEditor } from './PlainTextEditor';
import { RemoteContent } from './RemoteContent';
import { SaveButton, UnsavedChangesNote } from './SaveButton';
import { useComments } from './use-comments';

interface CommentsDialogProps {
  isOpen: boolean;
  name: string;
  onClose: () => void;
}

/** Comments on any name, opened with the `/opencomments` chat command. */
export function CommentsDialog({ isOpen, name, onClose }: CommentsDialogProps) {
  if (!isOpen || !name) return null;
  return <OpenCommentsDialog key={name} name={name} onClose={onClose} />;
}

function OpenCommentsDialog({ name, onClose }: Omit<CommentsDialogProps, 'isOpen'>) {
  const comments = useComments(name);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <ModalBackdrop onBackdropClick={onClose}>
      <div className="bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl w-[700px] max-w-[90vw] h-[500px] max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-theme-border">
          <div className="flex items-center gap-3">
            <span className="material-icons-round text-2xl text-warning">comment</span>
            <div>
              <h2 className="text-lg font-semibold text-theme-text">Comments</h2>
              <p className="text-sm text-theme-muted">{name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-hover-light dark:hover:bg-hover-dark text-theme-muted"
          >
            <span className="material-icons-round">close</span>
          </button>
        </div>

        <div className="flex-1 min-h-0 p-4 flex flex-col">
          <RemoteContent remote={comments}>
            {(text) => <PlainTextEditor value={text} onChange={comments.setDraft} />}
          </RemoteContent>
        </div>

        <div className="flex items-center justify-between px-5 py-4 border-t border-theme-border">
          <div>{comments.isModified && <UnsavedChangesNote />}</div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-input-light dark:border-input-dark text-theme-text hover:bg-gray-50 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <SaveButton
              label="Save"
              color="bg-primary hover:bg-primary-dark"
              isModified={comments.isModified}
              isSaving={comments.isSaving}
              onSave={() => void comments.save()}
            />
          </div>
        </div>
      </div>
    </ModalBackdrop>
  );
}
