import { describe, expect, it } from 'vitest';
import {
  joinLocalPath,
  joinServerPath,
  localPathTail,
  normalizeFolder,
  parentFolder,
  serverFileName,
  withAncestors,
} from '../../src/features/file-browser/paths';

describe('server paths', () => {
  it('normalizes the slashes that servers and links add', () => {
    expect(normalizeFolder('levels/ganis/')).toBe('levels/ganis');
    expect(normalizeFolder('/levels//')).toBe('levels');
    expect(normalizeFolder('/')).toBe('');
  });

  it('joins names without a leading slash at the root', () => {
    expect(joinServerPath('', 'levels')).toBe('levels');
    expect(joinServerPath('levels', 'start.nw')).toBe('levels/start.nw');
  });

  it('walks up to the root', () => {
    expect(parentFolder('levels/ganis')).toBe('levels');
    expect(parentFolder('levels')).toBe('');
    expect(parentFolder('')).toBe('');
  });

  it('takes the file name from a path', () => {
    expect(serverFileName('levels/start.nw')).toBe('start.nw');
    expect(serverFileName('start.nw')).toBe('start.nw');
  });

  it('lists a folder with everything above it', () => {
    expect(withAncestors('a/b/c')).toEqual(['a', 'a/b', 'a/b/c']);
    expect(withAncestors('')).toEqual([]);
  });
});

describe('local paths', () => {
  it('adds a separator only when the folder lacks one', () => {
    expect(joinLocalPath('C:\\', 'a.txt')).toBe('C:\\a.txt');
    expect(joinLocalPath('/home/', 'a.txt')).toBe('/home/a.txt');
    expect(joinLocalPath('C:\\files', 'a.txt')).toBe('C:\\files/a.txt');
  });

  it('shortens a path for display', () => {
    expect(localPathTail('C:\\games\\graal\\levels', 2)).toBe('graal/levels');
    expect(localPathTail('/home', 2)).toBe('home');
    expect(localPathTail('/', 1)).toBe('/');
  });
});
