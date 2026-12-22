import { configureMcpTool, getMcpSetup, removeMcpTool } from '../integrations/mcp-setup';
import {
  getRunningPort,
  isMobileServerRunning,
  mobileAppearance,
  restartMobileServer,
  setMobileEnabled,
} from '../integrations/mobile-api';
import { getMobileConfig, regenerateToken, setMobilePort } from '../integrations/mobile-config';
import { buildConnectUrls, getTailscaleStatus } from '../integrations/tailscale';
import { defineHandlers } from './define-handlers';
import { attempt } from './results';

/** Server start results carry an `error` string when the port could not be bound. */
function startOutcome<T extends { error?: string }>(result: T) {
  return { success: !result.error, ...result };
}

export const integrationHandlers = defineHandlers({
  'mcp-get-status': () => getMcpSetup(),
  'mcp-configure': ({ tool }: { tool: string }) => attempt(() => configureMcpTool(tool)),
  'mcp-remove': ({ tool }: { tool: string }) => attempt(() => removeMcpTool(tool)),

  'mobile-server-get-config': () => {
    const { enabled, port, token } = getMobileConfig();
    return {
      success: true,
      enabled,
      port,
      token,
      running: isMobileServerRunning(),
      runningPort: getRunningPort(),
    };
  },
  'mobile-server-set-enabled': async ({ enabled }: { enabled: boolean }) =>
    startOutcome(await setMobileEnabled(enabled)),
  'mobile-server-set-port': async ({ port }: { port: number }) => {
    setMobilePort(port);
    if (!isMobileServerRunning()) return { success: true, running: false };
    return startOutcome(await restartMobileServer());
  },
  'mobile-server-regenerate-token': () => ({ success: true, token: regenerateToken() }),
  'mobile-server-get-connect-info': async () => {
    const { port: configuredPort, token } = getMobileConfig();
    const port = getRunningPort() ?? configuredPort;
    const tailscale = await getTailscaleStatus();
    return {
      success: true,
      urls: buildConnectUrls(port, token, tailscale.dnsName),
      token,
      port,
      tailscale,
    };
  },
  'mobile-set-appearance': ({ accent, title }: { accent?: string; title?: string }) => {
    if (accent) mobileAppearance.accent = accent;
    if (title) mobileAppearance.title = title;
  },
});
