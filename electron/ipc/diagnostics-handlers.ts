import { ipcMain } from 'electron';
import { log } from '../logger';
import {
  addMark,
  getPerfState,
  openPerfFolder,
  setEnabled,
  startRecording,
  stopRecording,
} from '../perf/perf-session';
import { defineHandlers } from './define-handlers';
import { attempt } from './results';

export const diagnosticsHandlers = defineHandlers({
  'perf-get-state': () => attempt(() => ({ data: getPerfState() })),
  'perf-set-enabled': (enabled: boolean) =>
    attempt(() => {
      setEnabled(enabled);
      return { data: getPerfState() };
    }),
  'perf-start-recording': (options?: { frames?: boolean; cpuProfile?: boolean }) =>
    attempt(() => ({
      data: startRecording({
        frames: options?.frames ?? false,
        cpuProfile: options?.cpuProfile ?? false,
      }),
    })),
  'perf-stop-recording': () => attempt(async () => ({ data: await stopRecording() })),
  'perf-mark': (label: string) => attempt(() => addMark(label)),
  'perf-open-folder': () => attempt(openPerfFolder),
});

const MAX_LOGGED_ERROR_CHARS = 4000;

/** Uncaught renderer errors go into the main log, because the renderer's console is not saved. */
export function logRendererErrors(): void {
  ipcMain.on('renderer-error', (_event, text: unknown) => {
    log(`[Renderer] ${String(text).slice(0, MAX_LOGGED_ERROR_CHARS)}`);
  });
}
