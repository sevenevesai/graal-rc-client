import { ConnectionFailureDialog } from '../features/connect/ConnectionFailureDialog';
import { LoginNotice } from '../features/connect/LoginNotice';
import { LoginScreen } from '../features/connect/LoginScreen';
import { ServerListScreen } from '../features/connect/ServerListScreen';
import { TutorialProvider } from '../features/tutorial/TutorialContext';
import { ErrorBoundary } from './ErrorBoundary';
import { ServerSwitcher } from './ServerSwitcher';
import { useAppState, type AppState } from './use-app-state';
import { Workspace } from './Workspace';

export function App() {
  return (
    <ErrorBoundary>
      <Screens />
    </ErrorBoundary>
  );
}

function Screens() {
  const app = useAppState();
  const { phase } = app.connection;

  return (
    <>
      {phase.name === 'login' || phase.name === 'server-list' ? (
        <LoggedOut app={app} />
      ) : (
        <LoggedIn app={app} />
      )}
      {app.confirmDialog}
    </>
  );
}

function LoggedOut({ app }: { app: AppState }) {
  const { connection, login } = app;
  const { phase, failure } = connection;

  return (
    <>
      {phase.name === 'server-list' ? (
        <ServerListScreen
          servers={connection.servers}
          account={login.fields.account}
          connectingTo={phase.connectingTo}
          onConnect={app.connect}
          onCancelConnect={() => void connection.cancelConnect()}
          onBack={connection.backToLogin}
        />
      ) : (
        <LoginScreen form={login} onLogIn={app.logIn} />
      )}
      {login.notice && <LoginNotice text={login.notice} onDismiss={login.dismissNotice} />}
      {failure && <ConnectionFailureDialog failure={failure} onClose={connection.dismissFailure} />}
    </>
  );
}

function LoggedIn({ app }: { app: AppState }) {
  const { phase, serverName } = app.connection;

  return (
    <>
      {phase.name === 'connected' && serverName !== null && (
        <TutorialProvider onNavigateTool={app.openTool}>
          <Workspace app={app} serverName={serverName} />
        </TutorialProvider>
      )}
      {phase.name === 'switching' && (
        <div className="min-h-screen bg-slate-900 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin w-12 h-12 border-4 border-info border-t-transparent rounded-full mx-auto mb-4" />
            <p className="text-slate-400">Switching to {phase.to}…</p>
          </div>
        </div>
      )}
      <ServerSwitcher app={app} />
    </>
  );
}
