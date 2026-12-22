import { ipcMain, type IpcMainInvokeEvent } from 'electron';

/**
 * A request handler. It takes at most one argument from the renderer, so call sites name their
 * parameters; the event is second because almost no handler needs it.
 */
export type IpcHandler = (arg: never, event: IpcMainInvokeEvent) => unknown;

/** Identity function that keeps each handler's exact types for the `IpcHandlers` contract. */
export function defineHandlers<T extends Record<string, IpcHandler>>(handlers: T): T {
  return handlers;
}

export function registerHandlers(handlers: Record<string, IpcHandler>): void {
  for (const [channel, handler] of Object.entries(handlers)) {
    ipcMain.handle(channel, (event, arg: unknown) => handler(arg as never, event));
  }
}
