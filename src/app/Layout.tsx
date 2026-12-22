import { useState, type ReactNode } from 'react';
import { SettingsDialog } from '../features/settings/SettingsDialog';
import { useTutorial } from '../features/tutorial/TutorialContext';
import { AnnouncementDialog } from './AnnouncementDialog';
import { APP_TITLE } from './app-title';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { TitleBar } from './TitleBar';
import { toolTabs } from './tool-tabs';
import type { ToolId } from './tools';
import type { AppState } from './use-app-state';

interface LayoutProps {
  readonly app: AppState;
  readonly serverName: string;
  readonly onOpenTool: (tool: ToolId) => void;
  readonly children: ReactNode;
}

/** The frame around every tool: title bar, server header with tabs, and tool sidebar. */
export function Layout({ app, serverName, onOpenTool, children }: LayoutProps) {
  const { connection, messages } = app;
  const { account } = app.login.fields;
  const { setListOpen: setTutorialListOpen } = useTutorial();
  const [isAnnouncing, setIsAnnouncing] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  return (
    <div
      data-region="app"
      className="text-theme-text font-body h-screen overflow-hidden flex flex-col use-canvas-bg"
    >
      {/* One image per theme, so switching can fade between them. */}
      <div className="canvas-bg canvas-light" aria-hidden />
      <div className="canvas-bg canvas-dark" aria-hidden />

      <TitleBar showMaximize transparent={false} title={APP_TITLE} />
      <Header
        serverName={serverName}
        account={account}
        playerCount={connection.playerCount}
        npcServer={connection.npcServer}
        tabs={toolTabs(app)}
        onOpenPlayers={() => onOpenTool('players')}
        onAnnounce={() => setIsAnnouncing(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onDisconnect={() => void app.disconnect()}
      />

      <main data-region="content" className="flex-1 flex overflow-hidden relative z-10 min-h-0">
        <div className="flex-1 flex flex-col bg-surface-light/90 dark:bg-console-bg/90 backdrop-blur-sm relative min-w-0 overflow-hidden">
          {children}
        </div>
        <Sidebar
          activeTool={app.activeTool}
          onOpenTool={onOpenTool}
          hasNpcServer={app.hasNpcServer}
          unreadPmCount={Object.values(messages.unread).reduce((sum, count) => sum + count, 0)}
          pingMs={connection.pingMs}
          onOpenTutorials={() => setTutorialListOpen(true)}
        />
      </main>

      {isAnnouncing && (
        <AnnouncementDialog serverName={serverName} onClose={() => setIsAnnouncing(false)} />
      )}
      <SettingsDialog
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSettingsChange={app.setSettings}
        currentNickname={account}
        onClearPmHistory={messages.clearHistory}
        pmHistoryCount={
          Object.values(messages.conversations).filter((messages) => messages.length > 0).length
        }
      />
    </div>
  );
}
