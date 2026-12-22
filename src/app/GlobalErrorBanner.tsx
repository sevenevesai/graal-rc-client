interface GlobalErrorBannerProps {
  readonly error: string;
  readonly onDismiss: () => void;
  readonly onDisconnect: () => void;
}

export function GlobalErrorBanner({ error, onDismiss, onDisconnect }: GlobalErrorBannerProps) {
  const buttonClass =
    'px-3 py-1 text-sm bg-danger hover:opacity-90 text-white rounded transition-colors';
  return (
    <div className="fixed top-10 left-0 right-0 z-40 bg-danger border-b border-danger/60 px-4 py-3 flex items-center justify-between backdrop-blur-sm shadow-lg">
      <div className="flex items-center gap-3 min-w-0 text-red-100">
        <span className="material-icons-round shrink-0">error</span>
        <span className="text-sm truncate">{error}</span>
      </div>
      <div className="flex items-center gap-2 shrink-0 ml-4">
        <button onClick={onDismiss} className={buttonClass}>
          Dismiss
        </button>
        <button onClick={onDisconnect} className={buttonClass}>
          Disconnect
        </button>
      </div>
    </div>
  );
}
