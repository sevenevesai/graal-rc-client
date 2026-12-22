import React, { useState } from 'react';
import { LoadingIndicator, SECONDARY_BUTTON_CLASS, Toggle } from './SettingsControls';
import { MobileConnectSection } from './MobileConnectSection';
import { useMobileServer } from './use-mobile-server';

const TOKEN_MASK_LENGTH = 32;

/** Remote access from a phone. Settings here apply immediately, not through the dialog's Save. */
export const MobileTab: React.FC = () => {
  const server = useMobileServer();
  const [showToken, setShowToken] = useState(false);

  if (server.loading) return <LoadingIndicator />;

  const status = server.running ? 'Running' : server.enabled ? 'Enabled (not running)' : 'Off';

  return (
    <div className="space-y-5">
      <div className="p-4 bg-inset-light dark:bg-inset-dark/50 rounded-lg">
        <div className="text-sm font-medium text-theme-text">Mobile Access</div>
        <div className="text-xs text-theme-muted mt-1">
          Serve a phone-friendly page (chat, players, PMs) over your local network or Tailscale. The
          app must be running and connected. Add the page to your home screen for quick access.
        </div>
      </div>

      <div className="p-3 bg-warning/10 border border-warning/30 rounded-lg flex gap-2">
        <span className="material-icons-round text-warning text-base flex-shrink-0 mt-0.5">
          security
        </span>
        <div className="text-xs text-warning leading-relaxed">
          <span className="font-medium">This exposes RC admin actions to your network.</span> Access
          requires the secret token below — anyone with the link can send chat and PMs as you. Only
          share it over a trusted network (e.g. Tailscale). Regenerate the token to revoke old
          links.
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm font-medium text-theme-text">Enable mobile server</div>
          <div className="text-xs text-theme-muted mt-0.5">{status}</div>
        </div>
        <Toggle checked={server.enabled} onChange={server.toggleEnabled} disabled={server.busy} />
      </div>

      <div className="border-t border-theme-border pt-5">
        <label className="text-sm font-medium text-theme-text">Port</label>
        <div className="mt-2 flex items-center gap-2">
          <input
            type="number"
            value={server.portInput}
            min={1024}
            max={65535}
            onChange={(e) => server.setPortInput(e.target.value)}
            className="w-32 px-3 py-1.5 text-sm bg-inset-light dark:bg-inset-dark border border-input-light dark:border-input-dark rounded-lg text-theme-text focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
          <button
            onClick={server.applyPort}
            disabled={server.busy || server.portInput === String(server.port)}
            className={`px-3 py-1.5 text-sm disabled:opacity-50 ${SECONDARY_BUTTON_CLASS}`}
          >
            Apply
          </button>
        </div>
      </div>

      <MobileConnectSection
        urls={server.urls}
        tailscale={server.tailscale}
        port={server.port}
        running={server.running}
      />

      <div className="border-t border-theme-border pt-5">
        <div className="text-sm font-medium text-theme-text">Access token</div>
        <div className="mt-2 flex items-center gap-2">
          <code className="flex-1 min-w-0 px-2 py-1.5 bg-inset-light dark:bg-inset-dark rounded text-[11px] font-mono break-all">
            {showToken
              ? server.token
              : '•'.repeat(Math.min(server.token.length, TOKEN_MASK_LENGTH))}
          </code>
          <button
            onClick={() => setShowToken((v) => !v)}
            className={`px-2.5 py-1.5 text-xs flex-shrink-0 ${SECONDARY_BUTTON_CLASS}`}
          >
            {showToken ? 'Hide' : 'Show'}
          </button>
          <button
            onClick={server.regenerateToken}
            disabled={server.busy}
            className="px-2.5 py-1.5 text-xs bg-danger/10 hover:bg-danger/15 border border-danger/30 rounded-lg text-danger transition-colors disabled:opacity-50 flex-shrink-0"
          >
            Regenerate
          </button>
        </div>
      </div>

      {server.error && (
        <div className="p-3 bg-danger/10 border border-danger/30 rounded-lg text-xs text-danger">
          {server.error}
        </div>
      )}
    </div>
  );
};
