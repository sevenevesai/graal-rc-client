import { useEffect, useRef, useState } from 'react';
import { perfEvent } from '../../shared/perf/metrics';
import type { ScriptKind } from '../../shared/scripts';
import type { ServerInfo } from '../../shared/server';
import { resetBackupCache } from '../features/backup/use-panel-state';
import { RC_CHAT } from '../features/chat/channel-messages';
import { useChatChannels } from '../features/chat/use-chat-channels';
import { useChatInput } from '../features/chat/use-chat-input';
import { useConnection, type SessionEnd } from '../features/connect/use-connection';
import { useLoginForm } from '../features/connect/use-login-form';
import { resetPreviewCache } from '../features/file-browser/FileBrowserPanel';
import type { Player, PlayerOpenOptions } from '../features/players/PlayersPanel';
import { onEvent } from '../lib/ipc';
import { useStableCallback } from '../lib/use-stable-callback';
import { useOpenScripts } from './scripts/use-open-scripts';
import { isScriptTool, TOOL_OF_SCRIPT, type ToolId } from './tools';
import { describeUnsavedWork } from './unsaved-work';
import { useAppSettings } from './use-app-settings';
import { useConfirm } from './use-confirm';
import { useFileTools } from './use-file-tools';
import { useGlobalError } from './use-global-error';
import { usePlayerTabs } from './use-player-tabs';
import { usePrivateMessages } from './use-private-messages';

/**
 * Everything the app remembers, and the actions that touch more than one part of it. It lives
 * above the screens on purpose: chat starts arriving while the server list is still shown, and
 * open scripts survive a lost connection.
 */
export function useAppState() {
  const [activeTool, setActiveTool] = useState<ToolId>('chat');
  const { settings, setSettings, updateSettings } = useAppSettings();
  const globalError = useGlobalError();
  const { confirm, dialog: confirmDialog } = useConfirm();
  const login = useLoginForm(settings.nickname);
  const chat = useChatChannels(
    settings.logRcChat && settings.logFolder ? settings.logFolder : null,
  );
  const chatInput = useChatInput();
  const players = usePlayerTabs();
  const messages = usePrivateMessages(players.selected?.account ?? null);
  const files = useFileTools();
  const scripts = useOpenScripts({
    confirm,
    openInWindow: settings.openScriptsInNewWindow,
    showCompilerResults: settings.showScriptSaveToasts,
  });

  /** The server that the open scripts, files and players belong to. */
  const workServer = useRef<string | null>(null);
  const resetWork = () => {
    workServer.current = null;
    setActiveTool('chat');
    players.reset();
    messages.reset();
    files.reset();
    scripts.reset();
  };

  const connection = useConnection({
    ...login.fields,
    onSessionEnd: (reason: SessionEnd) => {
      globalError.dismiss();
      // Both are keyed by path only, so they would show one server's files on the next.
      resetBackupCache();
      resetPreviewCache();
      scripts.saveResults.tracker.reset();
      if (reason !== 'lost') chat.reset();
      if (reason === 'left') resetWork();
    },
  });

  useEffect(() => perfEvent('ui.tool', activeTool), [activeTool]);

  const openTool = useStableCallback((tool: ToolId) => {
    setActiveTool(tool);
    if (tool === 'chat') chat.select(RC_CHAT);
    // The players tool starts at its list, but a link to one player keeps the other tabs.
    if (tool === 'players') players.closeAll();
    else players.select(null);
    if (tool !== 'file-browser') files.clearLink();
  });

  // Script tools cannot work without the NPC-Server.
  const hasNpcServer = connection.npcServer.status === 'connected';
  useEffect(() => {
    if (!hasNpcServer && isScriptTool(activeTool)) openTool('chat');
  }, [hasNpcServer, activeTool, openTool]);

  const openPlayer = useStableCallback((player: Player, options?: PlayerOpenOptions) => {
    setActiveTool('players');
    players.show(player, options);
    messages.markRead(player.account);
  });

  const { dock } = scripts;
  useEffect(
    () =>
      onEvent('popup-dock-back', (script) => {
        dock(script);
        setActiveTool(TOOL_OF_SCRIPT[script.type]);
      }),
    [dock],
  );

  /** Resolves to whether unsaved work may be thrown away: there is none, or the user agrees. */
  const mayDiscardWork = async (confirmText: string): Promise<boolean> => {
    const message = describeUnsavedWork({
      scripts: scripts.unsaved,
      files: files.unsaved,
      isLevelModified: files.levelState?.modified ?? false,
    });
    return message === null || confirm({ title: 'Unsaved Changes', message, confirmText });
  };

  return {
    activeTool,
    settings,
    setSettings,
    globalError,
    confirmDialog,
    login,
    chat,
    chatInput,
    players,
    messages,
    files,
    scripts,
    connection,
    hasNpcServer,

    openTool,
    openPlayer,
    openAccount: useStableCallback(async (account: string, tab: 'attributes' | 'rights') =>
      openPlayer(await players.find(account), { tab }),
    ),
    openPmLink: useStableCallback((account: string, nickname: string, id: number) =>
      openPlayer({ id, account, nickname, level: 'Unknown' }, { tab: 'overview', focus: 'pm' }),
    ),
    openFileLink: useStableCallback(async (path: string) => {
      const destination = await files.followLink(path);
      if (destination === 'browser') setActiveTool('file-browser');
      if (destination === 'chat') openTool('chat');
    }),
    openLevel: useStableCallback(async (path: string) => {
      if (await files.openLevel(path)) openTool('level-editor');
    }),
    openScript: useStableCallback((kind: ScriptKind, name: string) => {
      setActiveTool(TOOL_OF_SCRIPT[kind]);
      void scripts.openByName(kind, name);
    }),

    logIn: useStableCallback(async (): Promise<string | null> => {
      await login.remember();
      return connection.logIn();
    }),
    connect: useStableCallback(async (server: ServerInfo) => {
      // Work kept after a lost connection must not be saved to a different server.
      if (workServer.current !== null && workServer.current !== server.name) {
        if (!(await mayDiscardWork('Discard and connect'))) return;
        resetWork();
      }
      workServer.current = server.name;
      const { nickname } = login.fields;
      if (nickname !== settings.nickname) updateSettings({ nickname });
      await connection.connect(server);
    }),
    disconnect: useStableCallback(async () => {
      if (await mayDiscardWork('Discard and disconnect')) await connection.disconnect();
    }),
    switchServer: useStableCallback(async (server: ServerInfo) => {
      if (!(await mayDiscardWork('Discard and switch'))) return;
      await connection.switchTo(server);
      // Afterwards, because leaving the old server on the way clears it.
      workServer.current = server.name;
    }),
  };
}

export type AppState = ReturnType<typeof useAppState>;
