import type { RemoteDraft } from '../../lib/use-remote-draft';
import { PlainTextEditor } from './PlainTextEditor';
import { RemoteContent } from './RemoteContent';
import { SaveButton, UnsavedChangesNote } from './SaveButton';

export function PlayerCommentsTab({ comments }: { comments: RemoteDraft<string> }) {
  return (
    <RemoteContent remote={comments}>
      {(text) => (
        <>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="material-icons-round text-warning">comment</span>
              <h3 className="text-sm font-semibold text-theme-text">Account Comments</h3>
            </div>
            {comments.isModified && <UnsavedChangesNote />}
          </div>

          <PlainTextEditor value={text} onChange={comments.setDraft} />

          <div className="flex justify-end pt-4 mt-4 border-t border-theme-border">
            <SaveButton
              label="Save Comments"
              color="bg-warning"
              isModified={comments.isModified}
              isSaving={comments.isSaving}
              onSave={() => void comments.save()}
            />
          </div>
        </>
      )}
    </RemoteContent>
  );
}
