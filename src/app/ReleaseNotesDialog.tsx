import { createPortal } from 'react-dom';
import { invoke } from '../lib/ipc';
import { RELEASES_URL } from '../lib/project-links';

interface ReleaseNotesDialogProps {
  readonly version: string;
  readonly notes: string;
  readonly onClose: () => void;
}

export function ReleaseNotesDialog({ version, notes, onClose }: ReleaseNotesDialogProps) {
  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-theme-border bg-gradient-to-r from-primary/10 to-primary/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
              <span className="material-icons-round text-primary">new_releases</span>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-theme-text">Release Notes</h3>
              <p className="text-sm text-primary font-medium">Version {version}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-hover-light dark:hover:bg-hover-dark text-gray-400 transition-colors"
            title="Close"
          >
            <span className="material-icons-round">close</span>
          </button>
        </div>

        <pre className="p-6 max-h-[60vh] overflow-y-auto custom-scrollbar whitespace-pre-wrap text-sm text-theme-text font-sans">
          {notes}
        </pre>

        <div className="flex justify-between items-center px-6 py-4 border-t border-theme-border bg-surface-light dark:bg-surface-dark/50">
          <button
            onClick={() => void invoke('open-external', RELEASES_URL)}
            className="text-sm text-primary hover:underline flex items-center gap-1"
          >
            <span className="material-icons-round text-sm">open_in_new</span>
            View all releases
          </button>
          <button
            onClick={onClose}
            className="ml-auto px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
