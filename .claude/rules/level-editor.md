---
paths:
  - 'src/features/level-editor/**'
  - 'tests/level-editor/**'
---

# Level editor

Mistakes here damage levels on live servers. `docs/level-editor.md` explains the design.

**Files**

- `.nw` text is Latin-1. Go through `decodeLevel` and `encodeLevel`, never through UTF-8.
- `BOARD` lines are runs of tiles. An empty cell (−1) ends a run and is never written as a tile.
- `destx` and `desty` of a link are text, such as `playerx`. Do not parse them as numbers.
- A level that failed to load or parse keeps its `loadError` and is never edited or saved. An empty
  level in its place would overwrite the file.
- Do not simplify the formulas in `level/tile-codec.ts`. They are inverses of each other.

**State**

- A `savedState` whose level is already on the map only moves the focus. Reloading it discards the
  unsaved edits of all cells.
- Levels are edited in place. Mark the cell dirty, then call `store.refresh()` or `commitEdit`.
- Nothing that runs per tile allocates, and panning does not render React.

**Tilesets**

- Keep the drawing order in `tileDefsForLevel`: server, script and overlay definitions sorted
  together, then level NPC definitions of all cells in script order without prefix filter.
- Expand level names (`#L`, `player.level.name`) for the level being composed. Those in NPC scripts
  mean the level the NPC is in.
- Parse both call syntaxes, `addtiledef("a.png", "town", 1)` and `addtiledef a.png,town,1`. Unquoted
  images are file names, not variables.
- Script conditions that are not understood count as false.

**Other**

- Flood fill stays iterative.
- NPC images come from the user's computer only. Do not request them from the server.
- Game artwork is not committed, not even as a test fixture.

Run `npx vitest run tests/level-editor` after a change.
