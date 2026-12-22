import {
  cancelBackup,
  dismissBackup,
  isRunning,
  useBackupRun,
  type BackupRunState,
} from './backup-runner';

const NEUTRAL_BUTTON =
  'py-2 rounded-lg transition-colors bg-inset-light dark:bg-inset-dark hover:bg-slate-300 dark:hover:bg-slate-600';

interface BackupActionsProps {
  /** False while nothing is selected. */
  canStart: boolean;
  isEstimating: boolean;
  error: string | null;
  onStart: () => void;
  onEstimate: () => void;
  onOpenOutput: () => void;
}

/** The panel's footer: start buttons, or the progress and outcome of a backup. */
export function BackupActions(props: BackupActionsProps) {
  const run = useBackupRun();

  const renderRun = () => {
    if (isRunning(run)) return <RunningBackup run={run} />;
    if (run.phase === 'complete') {
      return <FinishedBackup savedTo={run.currentFile} onOpenOutput={props.onOpenOutput} />;
    }
    if (run.phase === 'error') return <FailedBackup errors={run.errors} />;
    return <StartButtons {...props} />;
  };

  return (
    <div className="border-t border-theme-border p-4">
      {renderRun()}
      {props.error && (
        <div className="mt-2 p-2 bg-danger/10 border border-danger/30 rounded text-sm text-danger">
          {props.error}
        </div>
      )}
    </div>
  );
}

function StartButtons({ canStart, isEstimating, onStart, onEstimate }: BackupActionsProps) {
  return (
    <div className="flex gap-2">
      <button
        onClick={onEstimate}
        disabled={isEstimating}
        className="px-4 py-2 bg-inset-light dark:bg-inset-dark hover:bg-hover-light dark:hover:bg-hover-dark disabled:opacity-50 rounded-lg transition-colors text-sm flex items-center gap-1"
      >
        {isEstimating && <Spinner />}
        {isEstimating ? 'Scanning...' : 'Estimate'}
      </button>
      <button
        onClick={onStart}
        disabled={!canStart}
        className="flex-1 py-2 bg-orange-500 hover:bg-orange-600 disabled:bg-slate-300 disabled:dark:bg-slate-700 text-white disabled:text-slate-500 rounded-lg transition-colors font-medium flex items-center justify-center gap-2"
      >
        <span className="material-icons-round text-lg">backup</span>
        Start Backup
      </button>
    </div>
  );
}

function RunningBackup({ run }: { run: BackupRunState }) {
  const { phase, currentFile, filesCompleted, filesTotal, isCancelling } = run;
  const percent = filesTotal > 0 ? (filesCompleted / filesTotal) * 100 : 0;
  return (
    <div className="space-y-3">
      <div className="relative h-2 bg-inset-light dark:bg-inset-dark rounded-full overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 bg-primary transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-theme-muted">
          {phase === 'scanning' && 'Scanning...'}
          {phase === 'downloading' && `Downloading: ${currentFile}`}
          {phase === 'archiving' && 'Creating archive...'}
        </span>
        <span className="text-slate-500">
          {filesCompleted}/{filesTotal} files
        </span>
      </div>
      <button
        onClick={cancelBackup}
        disabled={isCancelling}
        className={
          isCancelling
            ? 'w-full py-2 rounded-lg flex items-center justify-center gap-2 bg-danger/15 text-danger cursor-not-allowed'
            : `w-full text-theme-text ${NEUTRAL_BUTTON}`
        }
      >
        {isCancelling && <Spinner />}
        {isCancelling ? 'Cancelling...' : 'Cancel'}
      </button>
    </div>
  );
}

function FinishedBackup(props: { savedTo: string; onOpenOutput: () => void }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-success">
        <span className="material-icons-round">check_circle</span>
        <span className="font-medium">Backup Complete</span>
      </div>
      <p className="text-sm text-slate-500 truncate" title={props.savedTo}>
        Saved to: {props.savedTo}
      </p>
      <div className="flex gap-2">
        <button onClick={dismissBackup} className={`flex-1 ${NEUTRAL_BUTTON}`}>
          New Backup
        </button>
        <button
          onClick={props.onOpenOutput}
          className="px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg transition-colors"
        >
          Open Folder
        </button>
      </div>
    </div>
  );
}

function FailedBackup({ errors }: { errors: readonly string[] }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-danger">
        <span className="material-icons-round">error</span>
        <span className="font-medium">Backup Failed</span>
      </div>
      {errors.map((error, index) => (
        <p key={index} className="text-sm text-danger">
          {error}
        </p>
      ))}
      <button onClick={dismissBackup} className={`w-full ${NEUTRAL_BUTTON}`}>
        Try Again
      </button>
    </div>
  );
}

function Spinner() {
  return <span className="material-icons-round text-sm animate-spin">refresh</span>;
}
