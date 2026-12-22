---
paths:
  - 'src/**'
---

# Renderer

- Tools mount only when the connection is ready, and script tools only while NC is connected.
  Mounting earlier shows errors for requests that cannot succeed.
- Monaco: use `src/editor/CodeEditor.tsx`, register the language in `beforeMount`, pass `defaultValue` instead of `value`, and keep
  the editor component outside its parent. `value` resets the scroll position on every render.
- Script models outlive unmounts so that undo survives tab switches. Whoever closes a tab calls
  `releaseScriptModels`; otherwise a reopened script inherits the old text and undo history.
- Read values in long-lived listeners through refs. IPC listeners are registered once and keep the
  first render's state.
- Settings live under `graal-rc-settings`. Renaming a field silently resets it for every user.
- List keys for NPCs combine id, name and index: servers return duplicates.
