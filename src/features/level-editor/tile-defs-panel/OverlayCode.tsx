import { useState } from 'react';
import { Icon } from '../components/Icon';
import {
  overlaysToScript,
  overlaysToTileDefsText,
  type OverlayEntry,
} from '../tileset/tile-def-overlay';

const COPIED_MESSAGE_MS = 1500;

/** The overlays as text to paste into a script or into `tiledefsOffline.txt`. */
export function OverlayCode({ overlays }: { overlays: OverlayEntry[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const script = overlaysToScript(overlays);

  return (
    <div className="border-t border-slate-800">
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={overlays.length === 0}
        className="w-full px-2 py-1.5 text-xs text-slate-400 flex items-center gap-1 hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <Icon name={isOpen ? 'expand_more' : 'chevron_right'} className="text-sm" />
        Generate Code
      </button>
      {isOpen && overlays.length > 0 && (
        <div className="px-2 pb-2 space-y-1.5">
          <textarea
            readOnly
            value={script}
            className="w-full h-24 px-2 py-1 bg-slate-950 border border-slate-700 rounded text-[11px] text-slate-300 font-mono resize-none"
          />
          <div className="flex gap-1">
            <CopyButton
              label="Copy GS2"
              text={script}
              className="border-emerald-800/60 text-emerald-300 hover:bg-emerald-900/30"
            />
            <CopyButton
              label="Copy TileDefs"
              text={overlaysToTileDefsText(overlays)}
              className="border-sky-800/60 text-sky-300 hover:bg-sky-900/30"
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface CopyButtonProps {
  label: string;
  text: string;
  className: string;
}

function CopyButton({ label, text, className }: CopyButtonProps) {
  const [message, setMessage] = useState<string | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Copied!');
    } catch (error) {
      console.warn('Could not write to the clipboard:', error);
      setMessage('Copy failed');
    }
    setTimeout(() => setMessage(null), COPIED_MESSAGE_MS);
  };

  return (
    <button
      onClick={() => void copy()}
      className={`flex-1 py-1 text-[11px] rounded border ${className}`}
    >
      {message ?? label}
    </button>
  );
}
