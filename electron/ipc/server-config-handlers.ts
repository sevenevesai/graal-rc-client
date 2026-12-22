import { snapshotPreWrite, snapshotRead } from '../backup/auto-snapshot';
import { openServerFlagsCaptureFolder } from '../diagnostics/server-flags-capture';
import { fireHook } from '../session/workspace';
import { defineHandlers } from './define-handlers';
import { withConnection } from './results';

export const serverConfigHandlers = defineHandlers({
  'get-server-options': (request?: { skipBackup?: boolean }) =>
    withConnection(async ({ rc, server }) => {
      const options = await rc.getServerOptions();
      if (!request?.skipBackup) {
        void snapshotRead(server.name, 'server-options', undefined, options, options);
      }
      return { options };
    }),

  'set-server-options': ({ options, skipBackup }: { options: string; skipBackup?: boolean }) =>
    withConnection(async ({ rc, server }) => {
      if (!skipBackup) await snapshotPreWrite(server.name, 'server-options', undefined);
      await rc.setServerOptions(options);
      fireHook('onServerOptionsChanged');
    }),

  'get-folder-config': (request?: { skipBackup?: boolean }) =>
    withConnection(async ({ rc, server }) => {
      const config = await rc.getFolderConfig();
      if (!request?.skipBackup) {
        void snapshotRead(server.name, 'folder-config', undefined, config, config);
      }
      return { config };
    }),

  'set-folder-config': ({ config, skipBackup }: { config: string; skipBackup?: boolean }) =>
    withConnection(async ({ rc, server }) => {
      if (!skipBackup) await snapshotPreWrite(server.name, 'folder-config', undefined);
      await rc.setFolderConfig(config);
      fireHook('onFolderConfigChanged');
    }),

  'get-server-flags': (request?: { skipBackup?: boolean; capturePackets?: boolean }) =>
    withConnection(async ({ rc, server }) => {
      rc.setServerFlagsCapture(request?.capturePackets ?? false);
      try {
        const flags = await rc.getServerFlags();
        if (!request?.skipBackup) {
          void snapshotRead(server.name, 'server-flags', undefined, flags, flags);
        }
        return { flags };
      } finally {
        rc.setServerFlagsCapture(false);
      }
    }),

  'set-server-flags': ({ flags, skipBackup }: { flags: string[]; skipBackup?: boolean }) =>
    withConnection(async ({ rc, server }) => {
      if (!skipBackup) await snapshotPreWrite(server.name, 'server-flags', undefined);
      await rc.setServerFlags(flags);
      fireHook('onServerFlagsChanged');
    }),

  'debug-open-server-flags-capture-folder': () => openServerFlagsCaptureFolder(),
});
