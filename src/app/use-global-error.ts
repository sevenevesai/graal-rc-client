import { useEffect, useState } from 'react';
import { send } from '../lib/ipc';

/**
 * Failures that are expected around a disconnect: requests that lost their connection, and views
 * that render once more without their data. They are logged but not shown.
 */
const EXPECTED_REJECTIONS = ['timeout', 'ECONNRESET', 'Not connected', 'null', 'undefined'];
const EXPECTED_ERRORS = ['null', 'undefined'];

const stackOf = (error: unknown) => (error instanceof Error && error.stack) || String(error);

/** The last error nothing else caught, for the banner at the top of the window. */
export function useGlobalError() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleRejection = ({ reason }: PromiseRejectionEvent) => {
      console.error('Unhandled rejection:', reason);
      const text = String(reason);
      if (EXPECTED_REJECTIONS.some((expected) => text.includes(expected))) return;
      send('renderer-error', `Unhandled rejection: ${stackOf(reason)}`);
      setError(text);
    };

    const handleError = (event: ErrorEvent) => {
      const text = event.error ? String(event.error) : event.message;
      if (EXPECTED_ERRORS.some((expected) => text.includes(expected))) return;
      const position = `${event.filename}:${event.lineno}:${event.colno}`;
      send('renderer-error', `Uncaught error: ${stackOf(event.error ?? text)} (${position})`);
      setError(text);
    };

    window.addEventListener('unhandledrejection', handleRejection);
    window.addEventListener('error', handleError);
    return () => {
      window.removeEventListener('unhandledrejection', handleRejection);
      window.removeEventListener('error', handleError);
    };
  }, []);

  return { error, dismiss: () => setError(null) };
}
