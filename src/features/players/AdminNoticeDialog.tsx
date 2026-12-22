import { useState } from 'react';
import { ModalBackdrop } from '../../components/ModalBackdrop';
import { invoke } from '../../lib/ipc';
import type { Player } from './player-types';

interface AdminNoticeDialogProps {
  player: Player;
  onClose: () => void;
}

/** Sends a notice that pops up in the player's game client. */
export function AdminNoticeDialog({ player, onClose }: AdminNoticeDialogProps) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    const result = await invoke('admin-message', { message, playerId: player.id });
    if (result.success) onClose();
    else setError(result.error);
  };

  return (
    <ModalBackdrop onBackdropClick={onClose}>
      <div className="w-[400px] bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl p-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-full bg-warning/20 flex items-center justify-center">
            <span className="material-icons-round text-warning">notifications_active</span>
          </div>
          <div>
            <h3 className="font-semibold text-theme-text">Quick Notice</h3>
            <p className="text-xs text-theme-muted">
              Sends a popup message to {player.nickname || player.account}
            </p>
          </div>
        </div>
        <textarea
          placeholder="Enter message..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          autoFocus
          className="w-full px-3 py-2 bg-inset-light dark:bg-inset-dark rounded-lg text-sm text-theme-text focus:outline-none focus:ring-2 focus:ring-warning resize-none"
        />
        {error && <p className="mt-2 text-xs text-danger">{error}</p>}
        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-theme-muted hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => void send()}
            disabled={!message}
            className="px-4 py-2 text-sm bg-warning text-white rounded-lg transition-colors disabled:opacity-50 flex items-center gap-1.5"
          >
            <span className="material-icons-round text-base">send</span>
            Send
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}
