/**
 * Reads how an NPC looks from its script without running it. Only calls with literal arguments are
 * recognised, in both syntaxes:
 *
 *   GS1:  setimg name;     setimgpart name 0 0 16 16;     (arguments split by spaces or commas)
 *   GS2:  setimg("name");  setimgpart("name", 0, 0, 16, 16);
 *
 * Calls with expressions are ignored, and the NPC is drawn with its plain image.
 */

export interface NpcScriptHints {
  /** Image that replaces the one in the level file. */
  image?: string;
  /** The part of the image to draw, in image pixels. */
  imagePart?: { x: number; y: number; width: number; height: number };
  /** Collision box from `setshape 1, width, height`, in pixels. */
  shape?: { width: number; height: number };
  /** Scale from `zoom = n` or `this.zoom = n`. */
  zoom?: number;
}

const MIN_ZOOM = 0.1;

const STATEMENT_START = '(?:^|;|\\{)\\s*';
const NUMBER = '([-+]?\\d+(?:\\.\\d+)?)';
const SEPARATOR = '(?:\\s*,\\s*|\\s+)';
/** Two groups: a quoted name or a bare one. */
const NAME = '(?:"([^"]+)"|([^"\\s,;]+))';

/** Match `name(args);` or `name args;` at the start of a statement. */
function callPattern(name: string, args: string): RegExp {
  return new RegExp(
    `${STATEMENT_START}${name}(?:\\s*\\(\\s*${args}\\s*\\)|\\s+${args})\\s*;`,
    'im',
  );
}

const SET_IMAGE = callPattern('setimg', NAME);
const SET_IMAGE_PART = callPattern(
  'setimgpart',
  [NAME, NUMBER, NUMBER, NUMBER, NUMBER].join(SEPARATOR),
);
/** The first argument is the shape type, which is always 1 (a box). */
const SET_SHAPE = callPattern('setshape', ['\\d+', NUMBER, NUMBER].join(SEPARATOR));
const SET_ZOOM = new RegExp(`${STATEMENT_START}(?:this\\.)?zoom\\s*=\\s*${NUMBER}\\s*;`, 'im');

/** Arguments of the first match, whichever syntax and quoting it used. */
function matchArguments(pattern: RegExp, script: string): string[] | null {
  const match = pattern.exec(script);
  return match && match.slice(1).filter((group) => group !== undefined);
}

export function parseNpcScriptHints(script: string): NpcScriptHints {
  const hints: NpcScriptHints = {};

  const image = matchArguments(SET_IMAGE, script);
  if (image) hints.image = image[0];

  const part = matchArguments(SET_IMAGE_PART, script);
  if (part) {
    const [x, y, width, height] = part.slice(1).map(Number);
    hints.image = part[0];
    hints.imagePart = { x, y, width, height };
  }

  const shape = matchArguments(SET_SHAPE, script);
  if (shape) {
    const [width, height] = shape.map(Number);
    hints.shape = { width, height };
  }

  const zoom = matchArguments(SET_ZOOM, script);
  if (zoom) hints.zoom = Math.max(MIN_ZOOM, Number(zoom[0]));

  return hints;
}
