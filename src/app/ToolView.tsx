import { useState } from 'react';
import { AutomationPanel } from '../features/automation/AutomationPanel';
import { BackupPanel } from '../features/backup/BackupPanel';
import { ChatView } from '../features/chat/ChatView';
import { FileBrowserPanel } from '../features/file-browser/FileBrowserPanel';
import { LevelEditorPanel } from '../features/level-editor/LevelEditorPanel';
import { CommentsDialog } from '../features/players/CommentsDialog';
import { FolderConfigPanel } from '../features/server-config/FolderConfigPanel';
import { ServerFlagsPanel } from '../features/server-config/ServerFlagsPanel';
import { ServerOptionsPanel } from '../features/server-config/ServerOptionsPanel';
import { SyncPanel } from '../features/sync/SyncPanel';
import { PlayersView } from './PlayersView';
import { INITIAL_LIST_STATES, ScriptToolView } from './ScriptToolView';
import type { ToolId } from './tools';
import type { AppState } from './use-app-state';

interface ToolViewProps {
  readonly app: AppState;
  readonly serverName: string;
  readonly onOpenTool: (tool: ToolId) => void;
}

/** The panel of the active tool. */
export function ToolView({ app, serverName, onOpenTool }: ToolViewProps) {
  const { activeTool, files, hasNpcServer, settings } = app;
  const [listStates, setListStates] = useState(INITIAL_LIST_STATES);

  switch (activeTool) {
    case 'chat':
      return <ChatTool app={app} serverName={serverName} />;
    case 'players':
      return <PlayersView app={app} serverName={serverName} />;
    case 'server-options':
      return <ServerOptionsPanel />;
    case 'server-flags':
      return <ServerFlagsPanel />;
    case 'folder-config':
      return <FolderConfigPanel />;
    case 'file-browser':
      return (
        <FileBrowserPanel
          initialPath={files.link?.folder}
          targetFile={files.link?.fileName}
          onNavigationComplete={files.finishLink}
          savedState={files.browserState}
          onStateChange={files.setBrowserState}
          downloadFolder={settings.downloadFolder}
          onOpenInLevelEditor={(path) => void app.openLevel(path)}
        />
      );
    case 'level-editor':
      return (
        <LevelEditorPanel
          onBack={() => onOpenTool('chat')}
          savedState={files.levelState}
          onStateChange={files.setLevelState}
          onFollowLink={(path) => void app.openLevel(path)}
          serverName={serverName}
          ncConnected={hasNpcServer}
        />
      );
    case 'weapons':
    case 'classes':
    case 'npcs':
      return (
        <ScriptToolView
          tool={activeTool}
          scripts={app.scripts}
          settings={settings}
          listStates={listStates}
          onListStatesChange={(changed) => setListStates((prev) => ({ ...prev, ...changed }))}
        />
      );
    case 'sync':
      return <SyncPanel serverName={serverName} ncConnected={hasNpcServer} />;
    case 'automation':
      return <AutomationPanel serverName={serverName} />;
    case 'backup':
      return <BackupPanel serverName={serverName} ncConnected={hasNpcServer} />;
  }
}

function ChatTool({ app, serverName }: { app: AppState; serverName: string }) {
  const [commentsName, setCommentsName] = useState<string | null>(null);
  const { chat, chatInput, settings } = app;

  return (
    <>
      <ChatView
        key={serverName}
        serverName={serverName}
        chat={chat}
        input={chatInput}
        fontSize={settings.chatFontSize}
        showTimestamps={settings.timestampMessages}
        onOpenAccount={app.openAccount}
        onOpenComments={setCommentsName}
        onPmClick={app.openPmLink}
        onFileClick={app.openFileLink}
      />
      <CommentsDialog
        isOpen={commentsName !== null}
        name={commentsName ?? ''}
        onClose={() => setCommentsName(null)}
      />
    </>
  );
}
