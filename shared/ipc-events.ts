import type { MetricsWindow } from './perf/metrics';
import type { PerfState } from './perf/state';
import type { AutomationEvent } from './automation';
import type { BackupProgress, RestoreProgress } from './backup';
import type { PopupScript } from './scripts';
import type { SyncEvent } from './sync';
import type { UpdateStatus } from './updater';

export interface NcStatus {
  readonly status: 'connecting' | 'connected' | 'disconnected' | 'failed';
  readonly message: string;
  /** The server refused the account, so reconnecting cannot help. */
  readonly isFatal?: boolean;
}

/** Messages the main process pushes to a renderer, with their payloads. */
export interface IpcEvents {
  'rc-chat': { source: string; message: string; channel: string };
  'rc-channel-join': { channel: string };
  'rc-disconnected': { message: string };
  'rc-ping': { ping: number };
  'rc-private-message': {
    playerId: number;
    playerAccount: string;
    playerNickname: string;
    message: string;
  };
  'nc-status': NcStatus;
  'player-count-changed': number;
  'mobile-pm-read': { account: string };

  'file-browser-activity': string;
  'file-browser-upload-progress': { current: number; total: number; fileName: string };
  'backup-progress': BackupProgress;
  'restore-progress': RestoreProgress;
  'restore-files-progress': RestoreProgress;
  'sync-event': SyncEvent;
  'automation-event': AutomationEvent;
  'git-event': { type: string };

  'popup-dock-back': PopupScript;

  'custom-css-changed': { content: string };
  'updater-status': UpdateStatus;
  'perf-state': PerfState;
}

/** One-way messages a renderer sends to the main process. */
export interface RendererMessages {
  'renderer-error': string;
  'perf-renderer-window': MetricsWindow;
}
