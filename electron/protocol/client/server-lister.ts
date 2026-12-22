import { firstValueFrom } from 'rxjs';
import type { Credential } from '../connection/credential';
import type { Server } from '../server-list/server';
import { ServerListConnection } from '../server-list/server-list-connection';

const LIST_TIMEOUT_MS = 10_000;

export class ServerLister {
  /** Rejects when the account is refused or the list does not arrive in time. */
  static async getServers(credential: Credential): Promise<Server[]> {
    const connection = new ServerListConnection();
    let timer: NodeJS.Timeout | undefined;
    try {
      await connection.connect(credential);
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`Timeout fetching server list (${LIST_TIMEOUT_MS / 1000}s)`)),
          LIST_TIMEOUT_MS,
        );
      });
      return await Promise.race([firstValueFrom(connection.servers$), timeout]);
    } finally {
      clearTimeout(timer);
      connection.close();
    }
  }
}
