import { expect, it } from 'vitest';
import {
  evaluateWeaponProgram,
  getWeaponProgram,
} from '../../src/features/level-editor/tileset/eval-weapon-tile-defs';
import {
  expandLevelTokens,
  parseWeaponTileDefs,
} from '../../src/features/level-editor/tileset/parse-weapon-tile-defs';
import { evaluateNumber } from '../../src/features/level-editor/tileset/script-text';

const imagesFor = (script: string, levelName: string, flags?: Record<string, boolean>) =>
  evaluateWeaponProgram(getWeaponProgram(script), levelName, flags).map((def) => def.image);

const TILES_SCRIPT = `
  // Runs when the player changes level.
  function onPlayerEnters() {
    if (gmap.name != this.lastmap) generateTiles();
  }

  function generateTiles() {
    removetiledefs();
    for (i = 0; i < 3; i++) { this.count = i; }
    if (serverr.winter) this.tiles = "tiles-snow.png";
    else this.tiles = "tiles-grass.png";

    if (player.level.name.starts("town_indoor") || player.level.name == "lobby.nw") {
      addtiledef("tiles-indoor.png", "", 1);
      return;
    } else if (player.level.name.starts("cave")) {
      return addtiledef2 tiles-cave.png,cave,16*4,32;
    }
    addtiledef #s(this.tiles),,5;
    addtiledef(this.tiles, "town", 1); /* addtiledef("commented.png", "", 1); */
    addtiledef tiles-common.png,,1;
  }
`;

it('stops at the first branch that returns', () => {
  expect(imagesFor(TILES_SCRIPT, 'town_indoor_3.nw')).toEqual(['tiles-indoor.png']);
  expect(imagesFor(TILES_SCRIPT, 'lobby.nw')).toEqual(['tiles-indoor.png']);
  expect(imagesFor(TILES_SCRIPT, 'cave-a1.nw')).toEqual(['tiles-cave.png']);
});

it('falls through to the definitions after the branches', () => {
  expect(imagesFor(TILES_SCRIPT, 'town_a1.nw')).toEqual([
    'tiles-grass.png',
    'tiles-grass.png',
    'tiles-common.png',
  ]);
});

it('offers the flags of the tileset function and follows them', () => {
  expect(getWeaponProgram(TILES_SCRIPT).flags).toEqual(['winter']);
  expect(imagesFor(TILES_SCRIPT, 'town_a1.nw', { winter: true })[0]).toBe('tiles-snow.png');
});

it.each([
  ['!serverr.winter', { winter: false }],
  ['serverr.winter == true', { winter: true }],
  ['serverr.winter == 0', { winter: false }],
  ['serverr.winter != true', { winter: false }],
  ['(serverr.winter) && server.Night', { winter: true, night: true }],
  ['!player.level.name.starts("cave")', {}],
  ['player.level.starts("town")', {}],
  ['"town.nw" == player.level', {}],
])('takes the branch when %s holds', (condition, flags: Record<string, boolean>) => {
  const script = `if (${condition}) addtiledef a.png,,1; else addtiledef b.png,,1;`;
  expect(imagesFor(script, 'town.nw', flags)).toEqual(['a.png']);
});

it('never applies a rule whose condition it does not understand', () => {
  const script = 'if (gmap.name != this.lastmap) addtiledef a.png,,1;';
  expect(imagesFor(script, 'town.nw')).toEqual([]);
  expect(getWeaponProgram(script).flags).toEqual([]);
});

it('evaluates code outside functions when no function defines tiles', () => {
  const script = 'function onCreated() { echo("hi"); }\naddtiledef("a.png", "", 1);';
  expect(imagesFor(script, 'town.nw')).toEqual(['a.png']);
});

it.each(['if (', 'function x() { if (a) {', 'addtiledef("a.png', '}}}', '/* open'])(
  'survives the incomplete script %j',
  (script) => {
    expect(imagesFor(script, 'town.nw')).toEqual([]);
  },
);

it('collects every call of a script in both syntaxes', () => {
  const { defs, warnings } = parseWeaponTileDefs(`
    this.tiles = "a.png";
    if (x) { this.tiles = "b.png"; }
    addtiledef(#s(this.tiles), "town", 5); // both images
    addtiledef2 c.png,#L,16*94,16+94;
    addtiledef "d.png","cave",1;
  `);
  expect(warnings).toEqual([]);
  expect(defs).toEqual([
    { image: 'a.png', prefix: 'town', type: 5, x: 0, y: 0 },
    { image: 'b.png', prefix: 'town', type: 5, x: 0, y: 0 },
    { image: 'c.png', prefix: '#L', type: 4, x: 1504, y: 110 },
    { image: 'd.png', prefix: 'cave', type: 1, x: 0, y: 0 },
  ]);
});

it('explains which calls it cannot read', () => {
  const { defs, warnings } = parseWeaponTileDefs(
    ['addtiledef a.png,town;', 'addtiledef #s(this.x),town,1;', 'addtiledef a.png,town,n;'].join(
      '\n',
    ),
  );
  expect(defs).toEqual([]);
  expect(warnings).toEqual([
    'Skipped (need 3 arguments, got 2): addtiledef a.png,town;',
    'Skipped (unresolved variable in image): addtiledef #s(this.x),town,1;',
    'Skipped (non-numeric type): addtiledef a.png,town,n;',
  ]);
});

it.each(['#L', 'this.level', 'this.level.name', 'player.level', 'player.level.name'])(
  'replaces %s with the level name',
  (token) => {
    const def = { image: 'a.png', prefix: token, type: 1, x: 0, y: 0 };
    expect(expandLevelTokens([def], 'town.nw')[0].prefix).toBe('town.nw');
  },
);

it.each([
  ['1024', 1024],
  ['-16', -16],
  ['16*94', 1504],
  ['16*2+8', 40],
  ['16*n', NaN],
  ['', NaN],
])('evaluates %j to %d', (expression, value) => {
  expect(evaluateNumber(expression)).toBe(value);
});
