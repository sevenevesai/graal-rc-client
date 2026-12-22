import type { CSSProperties } from 'react';
import { invoke } from '../lib/ipc';

interface TitleBarProps {
  readonly showMaximize?: boolean;
  readonly showMinimize?: boolean;
  readonly transparent?: boolean;
  readonly title?: string;
}

/** Electron's own property: which parts of a frameless window move it when dragged. */
const appRegion = (value: 'drag' | 'no-drag') => ({ WebkitAppRegion: value }) as CSSProperties;

const BUTTON_CLASS =
  'w-9 h-7 rounded transition-colors flex items-center justify-center text-slate-400 hover:text-white';
const NEUTRAL_BUTTON_CLASS = `${BUTTON_CLASS} hover:bg-slate-600/80 active:bg-slate-500/80`;

/** Replaces the system title bar, which these frameless windows do not have. */
export function TitleBar({
  showMaximize = false,
  showMinimize = true,
  transparent = true,
  title,
}: TitleBarProps) {
  return (
    <div
      data-region="titlebar"
      className={`fixed top-0 left-0 right-0 h-10 flex items-center justify-between z-50 no-theme-transition ${
        transparent ? '' : 'bg-slate-900 backdrop-blur-sm border-b border-slate-700/50'
      }`}
      style={appRegion('drag')}
    >
      <div className="flex items-center h-full pl-4">
        {title && (
          <span className="font-display text-sm tracking-widest uppercase scanline-text">
            {title}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1 h-full pr-2" style={appRegion('no-drag')}>
        {showMinimize && (
          <button
            onClick={() => void invoke('window-minimize')}
            className={NEUTRAL_BUTTON_CLASS}
            title="Minimize"
          >
            <span className="material-icons-round text-base">remove</span>
          </button>
        )}
        {showMaximize && (
          <button
            onClick={() => void invoke('window-maximize')}
            className={NEUTRAL_BUTTON_CLASS}
            title="Maximize"
          >
            <span className="material-icons-round text-sm">crop_square</span>
          </button>
        )}
        <button
          onClick={() => void invoke('window-close')}
          className={`${BUTTON_CLASS} hover:bg-danger active:opacity-90`}
          title="Close"
        >
          <span className="material-icons-round text-base">close</span>
        </button>
      </div>
    </div>
  );
}
