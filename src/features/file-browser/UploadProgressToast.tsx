import type { UploadProgress } from './use-transfers';

export function UploadProgressToast({ progress }: { progress: UploadProgress }) {
  const { current, total, fileName } = progress;
  return (
    <div className="fixed bottom-6 right-6 bg-surface-light dark:bg-surface-dark rounded-lg shadow-xl border border-theme-border p-4 z-40 min-w-[280px]">
      <div className="flex items-center gap-3 mb-2">
        <span className="material-icons-round text-primary animate-spin">sync</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-theme-text">
            Uploading {current} of {total}
          </p>
          <p className="text-xs text-theme-muted truncate">{fileName}</p>
        </div>
      </div>
      <div className="w-full bg-gray-200 dark:bg-slate-700 rounded-full h-1.5">
        <div
          className="bg-primary h-1.5 rounded-full transition-all duration-300"
          style={{ width: `${(current / total) * 100}%` }}
        />
      </div>
    </div>
  );
}
