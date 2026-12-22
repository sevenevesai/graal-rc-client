# Graal RC: guide for coding agents

Desktop client for administering Graal Online servers. Electron main process (`electron/`), React
renderer (`src/`), shared types (`shared/`). Start with `docs/architecture.md`; it says where code
goes.

## Commands

| Command                       | Success looks like                                                    |
| ----------------------------- | --------------------------------------------------------------------- |
| `npm ci`                      | exits 0; needs Node 22.12 or newer                                    |
| `npm run check`               | types, lint, format and tests all pass; run it before you finish      |
| `npx vitest run tests/<area>` | the summary line reports no failures                                  |
| `npx vite build`              | writes `dist/` and `dist-electron/`                                   |
| `npm run dev`                 | opens the app; only with the user's agreement, since it opens windows |

You cannot verify server behaviour without a login. Say so instead of claiming it works, and never
ask for or use the user's password. Actions in the running app change a live server for everyone on
it.

## Rules that prevent real failures

- IPC types come from the handlers. Add a handler with `defineHandlers` in `electron/ipc/`, call it
  with `invoke` from `src/lib/ipc.ts`. Do not touch `window.ipcRenderer` or add `@ts-ignore`.
- Handlers return `{ success: false, error }` instead of throwing (`electron/ipc/results.ts`).
- Read `session.current` per request. Background work compares `connectionId` before it changes
  shared state; without that, a closing connection kills the new one.
- List, download, upload and move through `electron/session/remote-directory.ts`. The server has one
  current directory per login, and interleaved requests use the wrong folder.
- Server text is untrusted. Player names and chat reach shell hooks, file names and the UI.
- `prompt`, `confirm` and `alert` do nothing in Electron. Use the dialogs in `src/components/`.
- Show editors with `src/editor/CodeEditor.tsx`. Importing `@monaco-editor/react` directly loads
  Monaco from a CDN, which the app's security policy blocks.
- `dependencies` holds only what loads from `node_modules` at run time. Everything Vite bundles goes
  in `devDependencies`, or it ships twice.
- Server text is Latin-1. Reading scripts or levels as UTF-8 corrupts them.

## Conventions

- Strict TypeScript, no `any`, no enums, no new `index.ts` barrels. Files `kebab-case.ts`,
  components `PascalCase.tsx`.
- Comments state constraints and reasons, never what the next line does or what changed.
- Tests check behaviour a caller can see. No real account names, server names or scripts anywhere.
- Before calling a packet understood, read `docs/protocol.md`.

## More

`docs/protocol.md` server quirks · `docs/level-editor.md` · `docs/performance.md` ·
`docs/releasing.md`. Claude Code also loads the path-scoped files in `.claude/rules/`; other agents
should read the one for the area they edit.
