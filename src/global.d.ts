/// <reference types="vite/client" />

import type { MetricsWindow } from '../shared/perf/metrics';

declare global {
  /** Repository URL from package.json. Defined in vite.config.ts. */
  const __PROJECT_URL__: string;

  interface Window {
    /** Exposed by electron/preload.ts. Untyped, so use the wrappers in src/lib/ipc.ts instead. */
    ipcRenderer: {
      /** Returns the unsubscribe function. */
      on(channel: string, listener: (event: unknown, payload: unknown) => void): () => void;
      send(channel: string, payload: unknown): void;
      invoke(channel: string, arg?: unknown): Promise<unknown>;
      /** Take the performance metrics the preload script collected since the last call. */
      perfTake?(): MetricsWindow;
    };
  }
}
