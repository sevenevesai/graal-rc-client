# Level editor

The level editor opens `.nw` levels from the server, shows the levels around them as one map, and
uploads changes. This document explains how it is built and which details are easy to break. The code
is in `src/features/level-editor/`.

## Structure

| Folder                 | Contents                                                                  |
| ---------------------- | ------------------------------------------------------------------------- |
| `level/`               | The level model: file format, tile encoding, entities, brushes, stitching |
| `tileset/`             | Tile definitions, tileset scripts, composition, the base tileset          |
| `render/`              | Canvas drawing, hit testing, camera, image loading                        |
| `hooks/`               | State and behaviour; `use-level-editor.ts` combines them                  |
| `components/`          | Toolbar, sidebar tabs and dialogs                                         |
| `tile-defs-panel/`     | The TileDefs tab                                                          |
| `LevelEditorPanel.tsx` | Layout, and the only file the rest of the app imports                     |

`level/` and most of `tileset/` are plain functions without React, DOM or IPC. They are covered by
`tests/level-editor/`.

### State

A map can hold dozens of levels of 4,096 tiles per layer, and a brush stroke changes them on every
pointer move. Copying that into React state is too slow, so:

- `CellStore` holds the loaded levels. They are **edited in place**, and whoever changes something
  visible calls `store.refresh()` to render React once.
- `Camera` holds position and zoom. Panning changes the camera and redraws the canvas without
  rendering React.
- Every layer has an offscreen canvas. Painting a tile redraws 16×16 pixels of it, and drawing the
  scene copies whole layers. Code that runs per tile does not allocate, which is why `tileSourceX` and
  `tileSourceY` are two functions instead of one returning a point.
- Inputs of the tileset composition (base tileset, definitions, script, overlays) are normal React
  state. An effect recomposes all cells when one of them changes.

`App` keeps `LevelEditorSavedState` (path, content and whether there are unsaved edits) of the
**focused** level, so the level survives switching to another tool. The editor reports every edit
there and gets it back as `savedState`. A path that is already on the map must therefore only move
the focus. Loading it again would discard the unsaved edits of all cells.

## File format

`.nw` files are line-based Latin-1 text. The app moves them as base64 of their bytes and never as
UTF-8. A level is 64×64 tiles of 16 pixels.

```text
GLEVNW01
BOARD <x> <y> <width> <layer> <tiles>
LAYERNAME <layer> <name>
LINK <destination> <x> <y> <width> <height> <destination x> <destination y>
SIGN <x> <y>
<text, several lines>
SIGNEND
CHEST <x> <y> <item> <sign index>
BADDY <x> <y> <type>
<three lines of dialog>
BADDYEND
NPC <image or -> <x> <y>
<script, several lines>
NPCEND
```

- **`BOARD` lines are runs, not rows.** A row with gaps has several lines, and an empty row has none.
  An empty cell is index −1. Writing it as a tile would cover the layers below.
- **Link destinations are text.** They can be numbers or expressions such as `playerx`.
- **Only `GLEVNW01` is supported.** Older formats and failed downloads become read-only cells. An
  empty level in their place would overwrite the file on the next save. A blank file is a new level.
- **Text outside Latin-1 cannot be saved**, so the editor reports the character instead of writing a
  wrong one.
- NPCs positioned beyond −900 were removed by moving them off the map and are not written.

### Tile numbers

A tile is a number from 0 to 4095, written as two base64 characters. The tileset image is 2048×512
pixels and holds the tiles in eight banks side by side, each 16 tiles wide and 32 high:

```text
x = (tile mod 16) · 16 + floor(tile / 512) · 256
y = (floor(tile / 16) · 16) mod 512
```

`level/tile-codec.ts` has these formulas, their inverse and the text encoding. An error there damages
every level that is saved.

## Tilesets

The tiles a player sees depend on the server and on the name of the level. Each cell gets its own
tileset: a base image with tile definitions drawn onto it.

### Base tileset

The first one available (`tileset/load-base-tileset.ts`):

1. the image marked with ★ in the TileDefs tab, stored per server,
2. the server file named by the `levelEditorTilesetPath` setting (`pics1.png` by default),
3. `pics1.png` from the user's own game install,
4. a generated placeholder with the number of each tile in hexadecimal.

The game's tileset belongs to its publisher and is not part of this repository. The placeholder puts
every tile at its real position, so a level edited with it is correct. The Tileset tab then shows how
to choose a real one.

### Tile definitions

A definition draws an image onto the tileset at a position, for levels whose name starts with a
prefix. They come from four sources (`tileset/compose-tileset.ts`), drawn in this order:

1. Sorted together by `prefix length + 100 · type`, so the more specific one ends up on top:
   - `levels/tiledefs/tiledefsOffline.txt` on the server,
   - the tileset script chosen for the server,
   - overlays placed by hand in the TileDefs tab. These ignore the prefix, so that they are visible
     while they are being placed.
2. `addtiledef` calls of level NPCs, in script order, from **every loaded cell** and without prefix
   filter. An NPC in one level of a map sets the tiles of the whole map.

Type 0 clears everything drawn before it. Level names in scripts (`#L`, `this.level`,
`player.level.name`) are kept while parsing. In a tileset script they mean the level being composed,
so one parsed script serves all levels. In an NPC they mean the level that contains the NPC.

Compositions are asynchronous because they load images. Each has a number (`compositionId`), and one
that was overtaken by a newer one is dropped.

### Tileset scripts

Many servers choose tilesets in a weapon or class script. Collecting its calls is not enough, because
the conditions decide which level gets which tileset:

```c
if (player.level.name.starts("town_indoor")) {
  addtiledef("tiles-indoor.png", "", 1);
  return;
}
addtiledef tiles-outdoor.png,,1;
```

`eval-weapon-tile-defs.ts` therefore runs the function with the most `addtiledef` calls:

- It understands `if`, `else`, `return`, string assignments, and both call syntaxes. Scripts mix GS2
  (`addtiledef("a.png", "town", 1)`) and GS1 (`addtiledef a.png,town,1`).
- Conditions can test the level name or a flag such as `serverr.winter`. Flags appear as switches in
  the TileDefs tab. Everything else counts as false, so a rule that is not understood is not applied.
- Loops and other calls are skipped.

NPC scripts go through the simpler `parse-weapon-tile-defs.ts`. It reads the calls that start a line
and ignores conditions. An image named by a variable gives one definition for each string that the
script assigns to the variable.

## Maps

Opening a level lists its folder and looks for neighbours (`level/stitching.ts`):

- **File names** in a grid scheme: a column letter and a row number (`town-a1`, `island_i-04`) or two
  signed numbers (`town_0_-1`).
- **Links on a border**, which also connect levels without a naming scheme.

When both name the same level, the file name wins. `.gmap` files are not read, because they usually
live in another folder.

The opened level is at grid (0, 0). World coordinates run through all cells, and `worldTileToCell`
converts them. The direct neighbours load at once, and further levels when their position becomes
visible, four at a time. Every loaded cell adds the targets of its own border links, so a map unfolds
while the user pans. Opening a level that is not on the map starts a new `MapSession`, and results
that belong to the old one are ignored.

Brush strokes and undo work across cells. A flood fill stays in the cell it started in, and uses a
stack because recursion could go 4,096 levels deep.

## Entities

NPCs are drawn from hints that a pattern search finds in their script (`setimg`, `setimgpart`,
`setshape`, `zoom`). Scripts are never executed, and calls with expressions are ignored. An NPC
without a known image is drawn as a figure.

Images come only from the user's computer: the cache of the GraalOnline Worlds client, and the folder
in the `levelEditorExtraImagesFolder` setting (`electron/services/local-image-cache.ts`). They are not
requested from the server, because a single map can name hundreds.

Ready-made tile objects in the Presets tab come from `tileobjects/objects*.txt` on the server.

## Input

| Input                  | Effect                                                             |
| ---------------------- | ------------------------------------------------------------------ |
| Left button            | Select and move an entity, or copy tiles into the brush            |
| Right button           | Paint, fill or erase; drag a copy of an entity; pan outside levels |
| Middle button, wheel   | Pan, zoom                                                          |
| `Alt` + click          | Pick the tile under the pointer                                    |
| Double-click           | Edit an entity; with `Ctrl` on a link, open its destination        |
| `B`, `G`, `E`, `F`     | Paint, fill, erase, flip the brush (`Shift+F` vertically)          |
| `Ctrl` + `S`, `Z`, `Y` | Save, undo, redo                                                   |

## Saving

Saving uploads the file, and the server reloads the level by itself. With several levels on the map, a
dialog lists the ones with unsaved edits. The account needs write rights for the folder.

## Known limits

- `App` stores only the focused level. Leaving the editor discards unsaved edits of other cells.
- Undo covers tiles. It does not cover entities or layers, and its steps refer to layer numbers, so
  they apply to the wrong layer after layers were moved or deleted.
- In NPC scripts, an `addtiledef` that follows other code on the same line is missed.
- Conditions with nested parentheses around `&&` or `||` count as false.
- `levelEditorTilesetPath` has no field in the settings dialog. The ★ mark is the way to choose a
  tileset.
