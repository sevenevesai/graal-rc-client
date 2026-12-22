import type { ServerInfo } from '../../../shared/server';

/** Servers whose name or description contains `query`, by name. */
export function findServers(servers: readonly ServerInfo[], query: string): ServerInfo[] {
  const needle = query.toLowerCase();
  return servers
    .filter(
      ({ name, description }) =>
        name.toLowerCase().includes(needle) || description.toLowerCase().includes(needle),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function countPlayers(servers: readonly ServerInfo[]): number {
  return servers.reduce((sum, { playercount }) => sum + playercount, 0);
}
