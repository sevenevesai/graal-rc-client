import { useEffect, type ReactNode } from 'react';
import type { RemoteDraft } from '../../lib/use-remote-draft';

interface RemoteContentProps<T> {
  remote: RemoteDraft<T>;
  children: (draft: T) => ReactNode;
}

/** Loads `remote` when first shown, then renders its draft below any error. */
export function RemoteContent<T>({ remote, children }: RemoteContentProps<T>) {
  const { draft, isLoading, loadError, saveError, dismissSaveError, load } = remote;

  // A failed load leaves `isLoaded` false, so it is retried only when the content is shown again.
  const isLoaded = remote.saved !== null;
  useEffect(() => {
    if (!isLoaded) void load();
  }, [isLoaded, load]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <span className="material-icons-round text-4xl text-primary animate-spin">refresh</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {loadError && (
        <ErrorCard message={loadError} actionLabel="Retry" onAction={() => void load()} />
      )}
      {saveError && (
        <ErrorCard
          message={`Save failed: ${saveError}`}
          actionLabel="Dismiss"
          onAction={dismissSaveError}
        />
      )}
      {draft !== null && children(draft)}
    </div>
  );
}

interface ErrorCardProps {
  message: string;
  actionLabel: string;
  onAction: () => void;
}

function ErrorCard({ message, actionLabel, onAction }: ErrorCardProps) {
  return (
    <div className="mb-4 bg-danger/10 border border-danger/30 rounded-xl p-4 text-center">
      <span className="material-icons-round text-danger text-2xl mb-2">error</span>
      <p className="text-sm text-danger">{message}</p>
      <button
        onClick={onAction}
        className="mt-3 px-4 py-2 bg-danger text-white rounded-lg text-sm hover:opacity-90"
      >
        {actionLabel}
      </button>
    </div>
  );
}
