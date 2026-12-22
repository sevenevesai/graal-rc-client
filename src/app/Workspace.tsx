import { Profiler } from 'react';
import { ScriptSaveToast } from '../features/scripts/ScriptSaveToast';
import { useTutorial } from '../features/tutorial/TutorialContext';
import { TutorialListDialog } from '../features/tutorial/TutorialListDialog';
import { TutorialOverlay } from '../features/tutorial/TutorialOverlay';
import { onRenderProfile } from '../lib/perf';
import { useStableCallback } from '../lib/use-stable-callback';
import { GlobalErrorBanner } from './GlobalErrorBanner';
import { Layout } from './Layout';
import { ToolView } from './ToolView';
import type { ToolId } from './tools';
import { UpdateNotification } from './UpdateNotification';
import type { AppState } from './use-app-state';

/** The app while it is connected to a server. */
export function Workspace({ app, serverName }: { app: AppState; serverName: string }) {
  const { activeTool, globalError, scripts } = app;
  const { notifyToolOpened } = useTutorial();
  const { saveResults } = scripts;

  const openTool = useStableCallback((tool: ToolId) => {
    app.openTool(tool);
    notifyToolOpened(tool);
  });

  return (
    <>
      {globalError.error !== null && (
        <GlobalErrorBanner
          error={globalError.error}
          onDismiss={globalError.dismiss}
          onDisconnect={() => void app.disconnect()}
        />
      )}
      <Layout app={app} serverName={serverName} onOpenTool={openTool}>
        <Profiler id={`tool:${activeTool}`} onRender={onRenderProfile}>
          <ToolView app={app} serverName={serverName} onOpenTool={openTool} />
        </Profiler>
      </Layout>
      {scripts.conflictDialog}
      <UpdateNotification />
      <ScriptSaveToast
        notifications={saveResults.toasts}
        onDismiss={saveResults.dismiss}
        onDismissAll={saveResults.dismissAll}
        onGoToLine={(name, kind) => app.openScript(kind, name)}
      />
      <TutorialListDialog />
      <TutorialOverlay />
    </>
  );
}
