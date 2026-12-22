import { Component, type ErrorInfo, type ReactNode } from 'react';
import { invoke } from '../lib/ipc';

interface ErrorBoundaryState {
  readonly error: Error | null;
}

/** Replaces the app with a way out when rendering fails. */
export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('The app failed to render:', error, info.componentStack);
  }

  /** The restarted app begins at the login screen, so the session behind it has to end too. */
  private readonly disconnectAndRetry = async (): Promise<void> => {
    const result = await invoke('disconnect');
    if (!result.success) console.error('Could not disconnect:', result.error);
    this.setState({ error: null });
  };

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    const buttonClass =
      'flex-1 px-4 py-2.5 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2';
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-10">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 max-w-lg w-full shadow-2xl">
          <div className="flex items-center gap-3 mb-4">
            <span className="material-icons-round text-4xl text-danger">error</span>
            <h1 className="text-xl font-bold text-white">Something went wrong</h1>
          </div>
          <p className="text-slate-300 mb-4">
            An unexpected error occurred. This might be due to a connection issue or a temporary
            problem.
          </p>
          <div className="bg-slate-900 rounded-lg p-4 mb-6 overflow-auto max-h-32">
            <code className="text-danger text-sm break-words">{String(error)}</code>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => void this.disconnectAndRetry()}
              className={`${buttonClass} bg-slate-700 hover:bg-slate-600`}
            >
              <span className="material-icons-round text-lg">logout</span>
              Disconnect & Retry
            </button>
            <button
              onClick={() => window.location.reload()}
              className={`${buttonClass} bg-info hover:opacity-90`}
            >
              <span className="material-icons-round text-lg">refresh</span>
              Reload App
            </button>
          </div>
        </div>
      </div>
    );
  }
}
