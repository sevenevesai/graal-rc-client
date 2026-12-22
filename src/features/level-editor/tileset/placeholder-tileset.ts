import {
  TILE_COUNT,
  TILESET_HEIGHT_PX,
  TILESET_WIDTH_PX,
  tileSourceX,
  tileSourceY,
} from '../level/tile-codec';
import { TILE_PX } from '../level/types';

/**
 * Stand-in for when no tileset image is available: every tile is a coloured square with a border
 * and its index in hexadecimal, so levels stay readable and tiles stay recognisable.
 */

type Rgb = readonly [number, number, number];

const GLYPH_WIDTH = 3;
const GLYPH_HEIGHT = 5;
const GLYPH_SPACING = 1;
const LABEL_LEFT = 3;
const LABEL_TOP = 6;
const LABEL_LENGTH = 3;
/** The digits 0 to F, five rows of three pixels each, from the top. */
const HEX_GLYPHS = [
  '111101101101111',
  '010110010010111',
  '111001111100111',
  '111001111001111',
  '101101111001001',
  '111100111001111',
  '111100111101111',
  '111001001001001',
  '111101111101111',
  '111101111001111',
  '111101111101101',
  '110101110101110',
  '111100100100111',
  '110101101101110',
  '111100111100111',
  '111100111100100',
];

/** Banks of the tileset differ in tint, neighbouring tiles in brightness. */
const BANK_TINTS: readonly Rgb[] = [
  [62, 104, 74],
  [104, 88, 58],
  [58, 92, 116],
  [106, 66, 72],
  [84, 72, 118],
  [54, 108, 106],
  [112, 100, 54],
  [88, 88, 96],
];
const BORDER_SHADE = 0.6;
const LABEL_COLOR: Rgb = [226, 232, 240];

export function createPlaceholderPixels(): Uint8ClampedArray<ArrayBuffer> {
  const pixels = new Uint8ClampedArray(TILESET_WIDTH_PX * TILESET_HEIGHT_PX * 4);
  const setPixel = (x: number, y: number, [red, green, blue]: Rgb, shade = 1) => {
    const at = (y * TILESET_WIDTH_PX + x) * 4;
    pixels[at] = red * shade;
    pixels[at + 1] = green * shade;
    pixels[at + 2] = blue * shade;
    pixels[at + 3] = 255;
  };

  for (let tile = 0; tile < TILE_COUNT; tile++) {
    const left = tileSourceX(tile);
    const top = tileSourceY(tile);
    const tint = BANK_TINTS[Math.floor(left / 256)];
    const shade = (left + top) % (TILE_PX * 2) === 0 ? 1 : 0.85;

    for (let y = 0; y < TILE_PX; y++) {
      for (let x = 0; x < TILE_PX; x++) {
        const isBorder = x === 0 || y === 0;
        setPixel(left + x, top + y, tint, isBorder ? BORDER_SHADE : shade);
      }
    }

    const label = tile.toString(16).padStart(LABEL_LENGTH, '0');
    for (let i = 0; i < LABEL_LENGTH; i++) {
      const glyph = HEX_GLYPHS[parseInt(label[i], 16)];
      const glyphLeft = left + LABEL_LEFT + i * (GLYPH_WIDTH + GLYPH_SPACING);
      for (let dot = 0; dot < GLYPH_WIDTH * GLYPH_HEIGHT; dot++) {
        if (glyph[dot] === '0') continue;
        const x = glyphLeft + (dot % GLYPH_WIDTH);
        const y = top + LABEL_TOP + Math.floor(dot / GLYPH_WIDTH);
        setPixel(x, y, LABEL_COLOR);
      }
    }
  }
  return pixels;
}

export function createPlaceholderTileset(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = TILESET_WIDTH_PX;
  canvas.height = TILESET_HEIGHT_PX;
  const image = new ImageData(createPlaceholderPixels(), TILESET_WIDTH_PX, TILESET_HEIGHT_PX);
  canvas.getContext('2d')?.putImageData(image, 0, 0);
  return canvas;
}
