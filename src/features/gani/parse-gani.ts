/*
 * Reads what the hover preview shows of a Graal animation (GANI0FP4). The format is line based:
 * SPRITE definitions and flags, then an ANI block of frames, then optional SCRIPT and MOVIE
 * blocks. A frame lists the sprites of each direction on a line of its own.
 */

export const DIRECTIONS = { up: 0, left: 1, down: 2, right: 3 } as const;
const DIRECTION_COUNT = 4;

/** Seconds per unit of WAIT. */
export const TICK_SECONDS = 0.05;
const DEFAULT_WAIT_TICKS = 2;

export interface GaniFrame {
  /** Ids of the sprites drawn in each direction, see `DIRECTIONS`. */
  sprites: number[][];
  waitTicks: number;
}

export interface Gani {
  spriteIds: ReadonlySet<number>;
  frames: GaniFrame[];
  loop: boolean;
  continuous: boolean;
  /** One set of sprites is drawn whichever way the character faces. */
  singleDirection: boolean;
  hasScript: boolean;
}

export function parseGani(text: string): Gani {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  const spriteIds = new Set<number>();
  const flags = new Set<string>();
  let frames: GaniFrame[] = [];
  let hasScript = false;

  for (let i = 0; i < lines.length; i++) {
    const fields = lines[i].split(/\s+/);
    const command = fields[0].toUpperCase();
    switch (command) {
      case 'SPRITE': {
        const id = parseInt(fields[1], 10);
        const hasRectangle = fields.length >= 7;
        if (hasRectangle && !Number.isNaN(id)) spriteIds.add(id);
        break;
      }
      case 'LOOP':
      case 'CONTINUOUS':
      case 'SINGLEDIRECTION':
        flags.add(command);
        break;
      case 'ANI':
      case 'SCRIPT':
      case 'MOVIE': {
        const block = blockAfter(lines, i, `${command}END`);
        i += block.length + 1;
        if (command === 'ANI') frames = parseFrames(block, flags.has('SINGLEDIRECTION'));
        if (command === 'SCRIPT') hasScript = block.some((line) => line !== '');
        break;
      }
    }
  }

  return {
    spriteIds,
    frames,
    loop: flags.has('LOOP'),
    continuous: flags.has('CONTINUOUS'),
    singleDirection: flags.has('SINGLEDIRECTION'),
    hasScript,
  };
}

/** The lines between `start` and the end marker, or the rest of the file without one. */
function blockAfter(lines: string[], start: number, endMarker: string): string[] {
  const end = lines.indexOf(endMarker, start + 1);
  return lines.slice(start + 1, end === -1 ? undefined : end);
}

/**
 * A frame ends at its WAIT line or, since WAIT is optional, when a line arrives that no longer
 * fits it.
 */
function parseFrames(lines: string[], singleDirection: boolean): GaniFrame[] {
  const linesPerFrame = singleDirection ? 1 : DIRECTION_COUNT;
  const frames: GaniFrame[] = [];
  let current: number[][] = [];

  const finishFrame = (waitTicks: number) => {
    frames.push({
      sprites: Array.from(
        { length: DIRECTION_COUNT },
        (_, direction) => current[singleDirection ? 0 : direction] ?? [],
      ),
      waitTicks,
    });
    current = [];
  };

  for (const line of lines) {
    if (line === '') {
      // Blank lines separate frames, but inside one they are a direction without sprites.
      const isInsideFrame = current.length > 0 && current.length < linesPerFrame;
      if (isInsideFrame) current.push([]);
    } else if (line.startsWith('WAIT ')) {
      finishFrame(parseInt(line.slice('WAIT '.length), 10) || 1);
    } else if (!line.startsWith('PLAYSOUND ')) {
      if (current.length === linesPerFrame) finishFrame(DEFAULT_WAIT_TICKS);
      current.push(parseSpriteIds(line));
    }
  }
  if (current.length > 0) finishFrame(DEFAULT_WAIT_TICKS);
  return frames;
}

/** Sprites are listed as "id x y", separated by commas. */
function parseSpriteIds(line: string): number[] {
  return line
    .split(',')
    .map((sprite) => sprite.trim().split(/\s+/))
    .filter((fields) => fields.length >= 3)
    .map(([id]) => parseInt(id, 10) || 0);
}
