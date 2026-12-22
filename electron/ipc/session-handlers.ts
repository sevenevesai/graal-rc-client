import { log } from '../logger';
import { ServerLister } from '../protocol/client/server-lister';
import { Credential } from '../protocol/connection/credential';
import { connect, disconnect, type ConnectRequest } from '../session/connect';
import type { ServerInfo } from '../../shared/server';
import { defineHandlers } from './define-handlers';
import { attempt, failure, withConnection } from './results';

export const sessionHandlers = defineHandlers({
  'list-servers': ({ account, password }: { account: string; password: string }) =>
    attempt(async () => {
      const servers = await ServerLister.getServers(new Credential(account, password));
      log(`[Session] Server list has ${servers.length} servers`);
      // Name and category are getters, which structured clone would drop.
      return {
        servers: servers.map((server): ServerInfo => ({
          name: server.name,
          category: server.category,
          language: server.language,
          description: server.description,
          playercount: server.playercount,
          address: server.address,
        })),
      };
    }),

  connect: async (request: ConnectRequest) => {
    try {
      await connect(request);
      return { success: true as const };
    } catch (error) {
      // Shown on the login screen, where an "Error: " prefix would only be noise.
      return error instanceof Error
        ? { success: false as const, error: error.message }
        : failure(error);
    }
  },

  disconnect: () => attempt(disconnect),

  'send-chat': ({ message }: { message: string }) =>
    withConnection(({ rc }) => rc.sendMessage(message)),

  'send-irc-chat': ({ channel, message }: { channel: string; message: string }) =>
    withConnection(({ rc }) => rc.sendIrcMessage(channel, message)),

  'set-nickname': ({ nickname }: { nickname: string }) =>
    withConnection(({ rc }) => rc.setNickname(nickname)),
});
