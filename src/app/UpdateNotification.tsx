import { useEffect, useRef, useState } from 'react';
import type { UpdateStatus } from '../../shared/updater';
import { invoke, onEvent } from '../lib/ipc';
import { ReleaseNotesDialog } from './ReleaseNotesDialog';

const PRIMARY_BUTTON_CLASS =
  'flex-1 px-3 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-dark transition-colors flex items-center justify-center gap-1.5';
const SECONDARY_BUTTON_CLASS =
  'px-3 py-2 text-theme-muted text-sm hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg transition-colors';

/** The updater's status, and whether there is news the user has not dismissed. */
function useUpdateStatus() {
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const announcedVersion = useRef<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const receive = (next: UpdateStatus) => {
      if (!isMounted) return;
      setStatus(next);
      const isNewVersion = next.available && next.version !== announcedVersion.current;
      if (isNewVersion) announcedVersion.current = next.version;
      if (isNewVersion || next.downloaded) setIsVisible(true);
    };

    const unsubscribe = onEvent('updater-status', receive);
    void invoke('updater-get-state').then(receive);
    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  return { status, isVisible, dismiss: () => setIsVisible(false) };
}

/** Offers an update in the corner of the window: download, progress, then restart. */
export function UpdateNotification() {
  const { status, isVisible, dismiss } = useUpdateStatus();
  const [showNotes, setShowNotes] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  if (!status || !isVisible) return null;
  if (!status.available && !status.downloading && !status.downloaded) return null;

  const run = async (action: 'updater-download' | 'updater-install') => {
    setFailure(null);
    const result = await invoke(action);
    if (!result.success) setFailure(result.error);
  };
  const error = status.error ?? failure;

  return (
    <div className="fixed bottom-4 right-4 z-50 w-80 animate-slide-in-up bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl border border-theme-border overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-primary/10 to-primary/5 border-b border-theme-border">
        <div className="flex items-center gap-2">
          <span className="material-icons-round text-primary">system_update</span>
          <span className="font-medium text-theme-text">
            {status.downloaded ? 'Update Ready' : 'Update Available'}
          </span>
        </div>
        <button
          onClick={dismiss}
          className="p-1 rounded hover:bg-hover-light dark:hover:bg-hover-dark text-gray-400 transition-colors"
          title="Dismiss"
        >
          <span className="material-icons-round text-sm">close</span>
        </button>
      </div>

      <div className="px-4 py-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-theme-muted">v{status.currentVersion}</span>
          <span className="material-icons-round text-gray-400 text-sm">arrow_forward</span>
          <span className="text-sm font-medium text-primary">v{status.version}</span>
        </div>

        {status.downloading && <DownloadProgress percent={status.progress} />}
        {error && <div className="text-xs text-danger mb-2">{error}</div>}

        <div className="flex items-center gap-2">
          {status.downloaded && (
            <>
              <button onClick={() => void run('updater-install')} className={PRIMARY_BUTTON_CLASS}>
                <span className="material-icons-round text-sm">restart_alt</span>
                Restart Now
              </button>
              <button onClick={dismiss} className={SECONDARY_BUTTON_CLASS}>
                Later
              </button>
            </>
          )}
          {status.downloading && !status.downloaded && (
            <div className="flex-1 text-center text-sm text-gray-500">Please wait...</div>
          )}
          {!status.downloading && !status.downloaded && (
            <>
              <button onClick={() => void run('updater-download')} className={PRIMARY_BUTTON_CLASS}>
                <span className="material-icons-round text-sm">download</span>
                Download
              </button>
              {status.releaseNotes && (
                <button
                  onClick={() => setShowNotes(true)}
                  className={SECONDARY_BUTTON_CLASS}
                  title="View release notes"
                >
                  <span className="material-icons-round text-sm">description</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {showNotes && status.version && status.releaseNotes && (
        <ReleaseNotesDialog
          version={status.version}
          notes={status.releaseNotes}
          onClose={() => setShowNotes(false)}
        />
      )}
    </div>
  );
}

function DownloadProgress({ percent }: { percent: number }) {
  return (
    <div className="mb-3">
      <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
        <span>Downloading...</span>
        <span>{percent}%</span>
      </div>
      <div className="w-full h-2 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden">
        <div
          className="h-full bg-primary rounded-full transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
