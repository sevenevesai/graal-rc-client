import type { IpcHandlers } from '../../electron/ipc';
import type { IpcEvents, RendererMessages } from '../../shared/ipc-events';

type Channel = keyof IpcHandlers;

/** What a call site passes: nothing, an optional argument, or a required one. */
type RequestArgs<C extends Channel> =
  Parameters<IpcHandlers[C]> extends []
    ? []
    : undefined extends Parameters<IpcHandlers[C]>[0]
      ? [arg?: Parameters<IpcHandlers[C]>[0]]
      : [arg: Parameters<IpcHandlers[C]>[0]];

export type IpcResult<C extends Channel> = Awaited<ReturnType<IpcHandlers[C]>>;

/** Call a main-process handler. Most resolve to `{ success: false, error }` instead of rejecting. */
export function invoke<C extends Channel>(
  channel: C,
  ...args: RequestArgs<C>
): Promise<IpcResult<C>> {
  return window.ipcRenderer.invoke(channel, ...args) as Promise<IpcResult<C>>;
}

/** Subscribe to a main-process event. Returns the unsubscribe function, ready for an effect. */
export function onEvent<E extends keyof IpcEvents>(
  event: E,
  listener: (payload: IpcEvents[E]) => void,
): () => void {
  return window.ipcRenderer.on(event, (_event, payload) => listener(payload as IpcEvents[E]));
}

export function send<M extends keyof RendererMessages>(
  message: M,
  payload: RendererMessages[M],
): void {
  window.ipcRenderer.send(message, payload);
}
