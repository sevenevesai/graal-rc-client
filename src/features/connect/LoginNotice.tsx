interface LoginNoticeProps {
  readonly text: string;
  readonly onDismiss: () => void;
}

/** A message about saved passwords, shown over the login screen and the server list. */
export function LoginNotice({ text, onDismiss }: LoginNoticeProps) {
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-full max-w-md px-4">
      <div className="flex items-start gap-3 p-3 bg-slate-800 border border-warning/50 rounded-lg shadow-xl">
        <span className="material-icons-round text-warning">lock_open</span>
        <p className="flex-1 text-sm text-slate-200">{text}</p>
        <button
          onClick={onDismiss}
          className="p-0.5 text-slate-400 hover:text-white transition-colors"
          title="Dismiss"
        >
          <span className="material-icons-round text-sm">close</span>
        </button>
      </div>
    </div>
  );
}
