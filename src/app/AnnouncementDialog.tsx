import { useState } from 'react';
import { invoke } from '../lib/ipc';

interface AnnouncementDialogProps {
  readonly serverName: string;
  readonly onClose: () => void;
}

/** Send an admin message to everyone on the server. */
export function AnnouncementDialog({ serverName, onClose }: AnnouncementDialogProps) {
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const announce = async () => {
    setIsSending(true);
    const result = await invoke('admin-message', { message: message.trim() });
    setIsSending(false);
    if (result.success) onClose();
    else setError(result.error);
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-[70]" onClick={onClose} />
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[450px] bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl z-[80] p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-warning/20 flex items-center justify-center">
            <span className="material-icons-round text-warning">campaign</span>
          </div>
          <div>
            <h3 className="font-semibold text-theme-text">Server Announcement</h3>
            <p className="text-sm text-theme-muted">
              Send a message to all players on {serverName}
            </p>
          </div>
        </div>

        <textarea
          placeholder="Enter your announcement message..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          autoFocus
          className="w-full px-3 py-2 bg-inset-light dark:bg-inset-dark border border-input-light dark:border-input-dark rounded-lg text-sm text-theme-text placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-warning resize-none"
        />
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-theme-muted hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => void announce()}
            disabled={!message.trim() || isSending}
            className="px-4 py-2 bg-warning text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
          >
            <span className={`material-icons-round text-lg ${isSending ? 'animate-spin' : ''}`}>
              {isSending ? 'refresh' : 'send'}
            </span>
            {isSending ? 'Sending...' : 'Send to All'}
          </button>
        </div>
      </div>
    </>
  );
}
