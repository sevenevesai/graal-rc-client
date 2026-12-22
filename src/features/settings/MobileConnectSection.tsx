import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { invoke } from '../../lib/ipc';
import { SECONDARY_BUTTON_CLASS } from './SettingsControls';
import { tailscaleSetupPrompt } from './tailscale-setup-prompt';
import type { TailscaleInfo } from './use-mobile-server';

const TAILSCALE_DOWNLOAD_URL = 'https://tailscale.com/download';
const TAILSCALE_ADMIN_URL = 'https://login.tailscale.com/admin/machines';
const COPIED_FEEDBACK_MS = 1500;

const isTailscaleUrl = (url: string, tailscale: TailscaleInfo) =>
  !!tailscale.dnsName && url.includes(tailscale.dnsName);

/** Tailscale status, the connect links and a QR code for the selected link. */
export const MobileConnectSection: React.FC<{
  urls: string[];
  tailscale: TailscaleInfo;
  port: number;
  running: boolean;
}> = ({ urls, tailscale, port, running }) => {
  const [selectedUrl, setSelectedUrl] = useState('');
  const [copied, setCopied] = useState<string | null>(null);

  // Keep the QR target valid as the list changes; prefer the Tailscale address,
  // which works from anywhere, over LAN-only ones.
  useEffect(() => {
    if (urls.length === 0) {
      setSelectedUrl('');
    } else if (!urls.includes(selectedUrl)) {
      setSelectedUrl(urls.find((u) => isTailscaleUrl(u, tailscale)) ?? urls[0]);
    }
  }, [urls, selectedUrl, tailscale]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
    } catch (e) {
      console.warn('Clipboard unavailable:', e);
    }
  };

  const setupPrompt = tailscaleSetupPrompt(port);

  return (
    <div className="border-t border-theme-border pt-5">
      <div className="text-sm font-medium text-theme-text">Connect from your phone</div>
      <div className="text-xs text-theme-muted mt-0.5 mb-2">
        Open one of these on your phone (the link includes your token), then add it to your home
        screen.
      </div>

      <div className="mb-3 p-3 rounded-lg border border-input-light dark:border-input-dark bg-inset-light dark:bg-inset-dark/40">
        <div className="flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
              tailscale.state === 'connected'
                ? 'bg-success'
                : tailscale.state === 'logged-out'
                  ? 'bg-warning'
                  : 'bg-gray-400'
            }`}
          />
          <span className="text-xs font-medium text-theme-text">
            {tailscale.state === 'connected'
              ? 'Tailscale connected'
              : tailscale.state === 'logged-out'
                ? 'Tailscale installed — not signed in'
                : 'Tailscale not detected'}
          </span>
          {tailscale.state === 'connected' && tailscale.dnsName && (
            <code className="ml-auto text-[11px] font-mono text-theme-muted truncate">
              {tailscale.dnsName}
            </code>
          )}
        </div>

        {tailscale.state !== 'connected' && (
          <div className="mt-2 space-y-2">
            <div className="text-[11px] text-theme-muted leading-relaxed">
              Tailscale lets your phone reach this app from <b>anywhere</b> over a private,
              encrypted network. Without it, only the LAN links below work, and only on the same
              Wi-Fi.
            </div>
            <ol className="text-[11px] text-gray-600 dark:text-gray-300 list-decimal ml-4 space-y-0.5">
              <li>Install Tailscale on this PC and sign in.</li>
              <li>
                Install the Tailscale app on your phone, sign into the <b>same</b> account.
              </li>
              <li>
                Reopen this tab — a <code>.ts.net</code> link will appear.
              </li>
            </ol>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => invoke('open-external', TAILSCALE_DOWNLOAD_URL)}
                className="px-3 py-1.5 text-xs bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors"
              >
                {tailscale.state === 'not-installed' ? 'Install Tailscale' : 'Get Tailscale'}
              </button>
              <button
                onClick={() => invoke('open-external', TAILSCALE_ADMIN_URL)}
                className={`px-3 py-1.5 text-xs ${SECONDARY_BUTTON_CLASS}`}
              >
                Admin console
              </button>
            </div>
            <div>
              <div className="text-[11px] text-theme-muted mb-1">
                Have a CLI AI (e.g. Claude Code)? Paste this to set it up for you:
              </div>
              <div className="relative">
                <pre className="px-2 py-2 pr-14 bg-background-light dark:bg-background-dark/60 rounded text-[10px] font-mono whitespace-pre-wrap break-words max-h-32 overflow-y-auto text-theme-text">
                  {setupPrompt}
                </pre>
                <button
                  onClick={() => copy(setupPrompt)}
                  className="absolute top-1.5 right-1.5 px-2 py-1 text-[10px] bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 rounded text-theme-text transition-colors"
                >
                  {copied === setupPrompt ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {urls.length === 0 ? (
        <div className="text-xs text-gray-400 dark:text-gray-500">
          {running ? 'No network address detected.' : 'Enable the server to see connect links.'}
        </div>
      ) : (
        <div className="space-y-3">
          {selectedUrl && (
            <div className="flex flex-col items-center gap-2">
              <div className="p-3 bg-white rounded-lg">
                <QRCodeSVG value={selectedUrl} size={176} level="M" marginSize={0} />
              </div>
              <div className="text-[11px] text-theme-muted">Scan with your phone camera</div>
              {urls.length > 1 && (
                <select
                  value={selectedUrl}
                  onChange={(e) => setSelectedUrl(e.target.value)}
                  className="max-w-full px-2 py-1 text-[11px] font-mono bg-inset-light dark:bg-inset-dark border border-input-light dark:border-input-dark rounded-lg text-theme-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                >
                  {urls.map((u) => (
                    <option key={u} value={u}>
                      {u.replace(/\?token=.*/, '')}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
          <div className="space-y-2">
            {urls.map((u) => {
              const viaTailscale = isTailscaleUrl(u, tailscale);
              return (
                <div key={u} className="flex items-center gap-2">
                  <code className="flex-1 min-w-0 px-2 py-1.5 bg-inset-light dark:bg-inset-dark rounded text-[11px] font-mono break-all">
                    <span
                      className={`mr-1.5 text-[10px] font-sans px-1.5 py-0.5 rounded align-middle ${
                        viaTailscale
                          ? 'bg-success/15 text-success'
                          : 'bg-gray-200 dark:bg-slate-600 text-gray-500 dark:text-gray-300'
                      }`}
                    >
                      {viaTailscale ? 'Tailscale' : 'LAN'}
                    </span>
                    {u}
                  </code>
                  <button
                    onClick={() => copy(u)}
                    className={`px-2.5 py-1.5 text-xs flex-shrink-0 ${SECONDARY_BUTTON_CLASS}`}
                  >
                    {copied === u ? 'Copied' : 'Copy'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
