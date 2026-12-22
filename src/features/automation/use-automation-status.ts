import { useEffect, useState } from 'react';
import type { AutomationStatus } from '../../../shared/automation';
import { invoke, onEvent } from '../../lib/ipc';

/** The outcome of the most recent hook, or null before it is known. */
export function useAutomationStatus(): AutomationStatus | null {
  const [status, setStatus] = useState<AutomationStatus | null>(null);

  useEffect(() => {
    void invoke('automation-get-status').then((result) => {
      if (result.success) setStatus(result.status);
    });
    return onEvent('automation-event', (event) => setStatus(event.status));
  }, []);

  return status;
}
