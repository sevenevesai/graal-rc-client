import { execFile } from 'node:child_process';
import * as os from 'node:os';

export type TailscaleState = 'not-installed' | 'logged-out' | 'connected';

const STATUS_TIMEOUT_MS = 2500;

const CLI_CANDIDATES =
  process.platform === 'win32'
    ? ['tailscale', 'C:\\Program Files\\Tailscale\\tailscale.exe']
    : [
        'tailscale',
        '/usr/bin/tailscale',
        '/usr/local/bin/tailscale',
        '/Applications/Tailscale.app/Contents/MacOS/Tailscale',
      ];

/** Run `tailscale status --json`; null when this path holds no binary. */
function runStatus(binary: string): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(
      binary,
      ['status', '--json'],
      { timeout: STATUS_TIMEOUT_MS, windowsHide: true },
      (error, stdout) => {
        const missing = error && (error as NodeJS.ErrnoException).code === 'ENOENT';
        // Any other outcome, even a non-zero exit, means the binary exists but is stopped.
        resolve(missing ? null : stdout.toString());
      },
    );
  });
}

/**
 * Probe the local Tailscale CLI. "Not installed" (no binary at any candidate path) is told apart
 * from "installed but stopped or logged out" so the settings page can suggest the right next
 * step. `dnsName` is the MagicDNS name.
 */
export async function getTailscaleStatus(): Promise<{
  state: TailscaleState;
  dnsName: string | null;
}> {
  for (const binary of CLI_CANDIDATES) {
    const output = await runStatus(binary);
    if (output === null) continue;
    try {
      const status = JSON.parse(output);
      const raw = status?.Self?.DNSName;
      const dnsName = typeof raw === 'string' && raw ? raw.replace(/\.$/, '') : null;
      const connected = status?.BackendState === 'Running' && dnsName !== null;
      return { state: connected ? 'connected' : 'logged-out', dnsName };
    } catch {
      // No parseable status (stopped daemon prints an error instead): installed, not usable.
      return { state: 'logged-out', dnsName: null };
    }
  }
  return { state: 'not-installed', dnsName: null };
}

/** Connect URLs for the mobile page: the Tailscale name first, then LAN IPv4 addresses. */
export function buildConnectUrls(port: number, token: string, dnsName: string | null): string[] {
  const query = `/?token=${encodeURIComponent(token)}`;
  const urls = dnsName ? [`http://${dnsName}:${port}${query}`] : [];
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family === 'IPv4' && !address.internal) {
        urls.push(`http://${address.address}:${port}${query}`);
      }
    }
  }
  return urls;
}
