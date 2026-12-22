import { describe, expect, it } from 'vitest';
import { DIRECTIONS, parseGani } from '../../src/features/gani/parse-gani';

const gani = (...lines: string[]) => parseGani(['GANI0FP4', ...lines].join('\r\n'));

describe('parseGani', () => {
  it('reads sprites and flags', () => {
    const result = gani(
      'SPRITE    0   SPRITES    0    0   24   12 shadow',
      'SPRITE    1      BODY    0    0   32   32',
      'SPRITE    2 incomplete',
      'LOOP',
      'CONTINUOUS',
    );
    expect([...result.spriteIds]).toEqual([0, 1]);
    expect(result).toMatchObject({ loop: true, continuous: true, singleDirection: false });
  });

  it('reads one line of sprites per direction, and the frame length', () => {
    const { frames } = gani(
      'ANI',
      '0 1 2',
      '1 1 2',
      '2 1 2, 3 4 5',
      '3 1 2',
      'PLAYSOUND step.wav 1.5 2',
      'WAIT 4',
      'ANIEND',
    );
    expect(frames).toEqual([{ sprites: [[0], [1], [2, 3], [3]], waitTicks: 4 }]);
    expect(frames[0].sprites[DIRECTIONS.down]).toEqual([2, 3]);
  });

  it('separates frames that have no WAIT', () => {
    const frame = ['0 0 0', '1 0 0', '2 0 0', '3 0 0', ''];
    const { frames } = gani('ANI', ...frame, ...frame, ...frame, 'ANIEND');
    expect(frames.map((f) => f.sprites)).toEqual(Array(3).fill([[0], [1], [2], [3]]));
  });

  it('keeps a direction without sprites in its place', () => {
    const { frames } = gani('ANI', '0 0 0', '', '2 0 0', '3 0 0', 'WAIT 1', 'ANIEND');
    expect(frames[0].sprites).toEqual([[0], [], [2], [3]]);
  });

  it('repeats the only line of a single-direction frame for every direction', () => {
    const { frames } = gani('SINGLEDIRECTION', 'ANI', '7 0 0', '', '8 0 0', '', 'ANIEND');
    expect(frames.map((f) => f.sprites)).toEqual([Array(4).fill([7]), Array(4).fill([8])]);
  });

  it('does not read commands inside script and movie blocks', () => {
    const result = gani('SCRIPT', 'LOOP', 'SCRIPTEND', 'MOVIE', 'CONTINUOUS', 'MOVIEEND');
    expect(result).toMatchObject({ loop: false, continuous: false, hasScript: true });
  });

  it('ignores an empty script', () => {
    expect(gani('SCRIPT', 'SCRIPTEND').hasScript).toBe(false);
  });

  it('accepts a file that is not an animation', () => {
    expect(parseGani('hello')).toMatchObject({ frames: [], loop: false });
  });
});
