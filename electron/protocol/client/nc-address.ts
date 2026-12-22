import type { ServerAddress } from '../connection/server-address';

export interface NcAnnouncement extends ServerAddress {
  readonly token?: string;
}

/** Reads the `#NC <host> <port> [token]` line that the server sends as chat, or null. */
export function parseNcAnnouncement(line: string, serverHost: string): NcAnnouncement | null {
  const [command, host, port, ...token] = line.split(/\s+/);
  if (command !== '#NC' || port === undefined) return null;
  return {
    host: reachableHost(host, serverHost),
    port: parseInt(port, 10),
    token: token.length > 0 ? token.join(' ') : undefined,
  };
}

/** Finds `ip,port` in the answer to a location request, or null. */
export function parseNcLocation(text: string, serverHost: string): ServerAddress | null {
  const match = /(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}),(\d+)/.exec(text);
  const port = match ? parseInt(match[2], 10) : 0;
  return match && port > 0 ? { host: reachableHost(match[1], serverHost), port } : null;
}

/** An NPC-Server on the same machine as the RC server is announced with a loopback address. */
function reachableHost(host: string, serverHost: string): string {
  return host === '127.0.0.1' || host === 'localhost' ? serverHost : host;
}
