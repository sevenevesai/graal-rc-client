import { describe, expect, it } from 'vitest';
import { isStockFile, parseFilePath } from '../../src/features/chat/file-links';

describe('parseFilePath', () => {
  it('keeps paths that start at a server folder', () => {
    expect(parseFilePath('levels/town/a.nw')).toEqual({ folder: 'levels/town', fileName: 'a.nw' });
    expect(parseFilePath('Logs/rc.txt')).toEqual({ folder: 'Logs', fileName: 'rc.txt' });
  });

  it('puts paths printed by /find below levels', () => {
    expect(parseFilePath('images/a.png')).toEqual({ folder: 'levels/images', fileName: 'a.png' });
  });

  it('reports a bare file name as not located', () => {
    expect(parseFilePath('a.png')).toEqual({ folder: null, fileName: 'a.png' });
  });
});

describe('isStockFile', () => {
  it('matches the stock folders only', () => {
    expect(isStockFile('imagemainfiles/gifs/a.gif')).toBe(true);
    expect(isStockFile('MainFiles/a.txt')).toBe(true);
    expect(isStockFile('levels/mainfiles/a.txt')).toBe(false);
    expect(isStockFile('mainfiles2/a.txt')).toBe(false);
  });
});
