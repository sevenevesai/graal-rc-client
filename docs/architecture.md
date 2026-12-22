# Architecture

Graal RC is an Electron app. The main process owns the server connection, files and local services.
The renderer is a React app that only talks to the main process.

```mermaid
flowchart LR
  subgraph renderer [Renderer: src/]
    ui[React features] --> ipcClient[lib/ipc.ts]
  end
  subgraph main [Main process: electron/]
    handlers[ipc/ handlers] --> sess[session/]
    sess --> protocol[protocol/ clients]
    sess --> services[services/ sync, automation, git]
    handlers --> backup[backup/]
    apis[integrations/ MCP and mobile APIs] --> sess
  end
  ipcClient <-->|typed IPC| handlers
  protocol <-->|TCP| server[(Graal server)]
  apis <-->|HTTP| tools[AI tools, phone]
```

## Folders

| Path                     | Holds                                                                    |
| ------------------------ | ------------------------------------------------------------------------ |
| `electron/main.ts`       | Start-up order and quit rules, nothing else                              |
| `electron/app/`          | Windows, tray, saved window layout                                       |
| `electron/session/`      | The one active connection, login and retries, services bound to it       |
| `electron/ipc/`          | Request handlers, one file per area                                      |
| `electron/protocol/`     | Sockets, encryption, packets, the RC and NC clients. No Electron imports |
| `electron/backup/`       | Server backups, restores, automatic snapshots, script export formats     |
| `electron/services/`     | Sync, automation hooks, git, updates, local file indexes                 |
| `electron/integrations/` | Local HTTP APIs for AI tools and phones                                  |
| `shared/`                | Types and constants both processes use                                   |
| `src/app/`               | App shell: login, tabs, routing between tools                            |
| `src/features/`          | One folder per tool                                                      |
| `src/editor/`            | Monaco setup and the GS2 language: syntax, completion, linter            |
| `mcp-server/`            | Stdio MCP server that forwards to the app's local API                    |
| `tests/`                 | Vitest suites, mirroring the source folders                              |

## IPC

Handlers are the contract. A handler map in `electron/ipc/` declares its argument and returns its
result; `src/lib/ipc.ts` infers both for `invoke`. Changing a handler breaks every call site that no
longer fits, at compile time. There is no separate list of channels to keep in step.

```ts
// electron/ipc/player-handlers.ts
'get-comments': ({ name }: { name: string }) =>
  withConnection(async ({ rc }) => ({ comments: await rc.getComments(name) })),

// anywhere in src/
const result = await invoke('get-comments', { name });
if (!result.success) return showError(result.error);
setComments(result.comments);
```

- Handlers do not reject. `attempt`, `withConnection` and `withNpcServer` in
  `electron/ipc/results.ts` turn errors into `{ success: false, error }`, because an exception
  that crosses IPC loses its type.
- Events from the main process are listed with their payloads in `shared/ipc-events.ts`. Send with
  `sendToMainWindow`, receive with `onEvent`.

To add a feature: write the handler, add the map to `electron/ipc/index.ts` if it is new, then call
it with `invoke`.

## Connection lifecycle

`session.current` is null or the active connection. `connect()` logs in to RC and returns; the
NPC-Server login continues in the background and reports through `nc-status` events, and scripting
tools appear once it succeeds.

Three rules keep an old connection from damaging a new one:

- Each connection has a `connectionId`. Background work and socket listeners compare it before they
  touch shared state.
- `disconnect()` clears `session.current` before it closes the sockets, so their own disconnect
  events are recognised as stale.
- Cancelling a login in the UI calls `disconnect` as well. Hiding the dialog alone would leave a
  live login behind.

Everything else that belongs to a connection (sync, automation hooks, popups, chat history, the
file index) is disposed in `closeSession` and `disposeWorkspace`.

## Security boundaries

Text from a server is written by strangers, and the windows showing it can reach the disk through
IPC. So:

- Windows run sandboxed, with context isolation and without Node.js. The preload script exposes only
  the IPC functions.
- Built pages carry a content security policy (`vite.config.ts`) that allows no code from outside the
  app. Fonts and Monaco are bundled for that reason.
- File and folder names from the server are checked before they become local paths
  (`electron/protocol/client/folder-listing.ts`).

`SECURITY.md` lists what the app exposes to the network and to other programs.

## Settings and data

| What                                     | Where                                                         |
| ---------------------------------------- | ------------------------------------------------------------- |
| UI settings, saved accounts, PM history  | `localStorage`; passwords are encrypted by the main process   |
| Settings the main process acts on        | Pushed by the renderer into `electron/session/preferences.ts` |
| Snapshots, captures, window layout, logs | The app data directory                                        |
| Sync state                               | `.graal-sync/` inside the user's workspace folder             |

Before the app changes server options, flags, folder configuration or player properties, it stores a
snapshot of the previous state (`electron/backup/auto-snapshot.ts`). A failed snapshot is logged and
never blocks the user's change.

## Related documents

- [Protocol notes](protocol.md): packets, encodings and server behaviour
- [Level editor](level-editor.md): file format, tilesets, stitching
- [Performance](performance.md): recording and comparing captures
- [Releasing](releasing.md): versions, signing, update manifests
