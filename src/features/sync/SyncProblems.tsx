import React from 'react';
import type { FailedUpload } from '../../../shared/sync';

interface SyncProblemsProps {
  /** Why the last action failed. */
  error: string | null;
  failedUploads: FailedUpload[];
}

/** What went wrong since the last sync, including uploads that ran in the background. */
export const SyncProblems: React.FC<SyncProblemsProps> = ({ error, failedUploads }) => {
  if (!error && failedUploads.length === 0) return null;
  return (
    <div className="p-3 bg-danger/10 border border-danger/30 rounded-lg text-xs text-danger space-y-1">
      {error && <p>{error}</p>}
      {failedUploads.length > 0 && (
        <>
          <p className="font-medium">
            {failedUploads.length} change(s) not uploaded. Save the file again to retry.
          </p>
          <div className="max-h-32 overflow-auto">
            {failedUploads.map((upload) => (
              <div key={upload.path} className="truncate py-0.5" title={upload.error}>
                {upload.path}: {upload.error}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
