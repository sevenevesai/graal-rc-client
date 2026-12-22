import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  decodeScriptName,
  encodeScriptName,
  normalizeLineBreaks,
  parseScriptPath,
  scriptPath,
} from '../../electron/services/sync/script-files';

const WORKSPACE = path.resolve('workspace');

describe('script file names', () => {
  it.each([
    'Example',
    '-Staff/Tools/Example',
    '100% done',
    'already%2Fencoded',
    'a\\b:c*d?e"f<g>h|i',
    'café',
  ])('round-trips %s', (name) => {
    expect(encodeScriptName(name)).not.toMatch(/[/\\:*?"<>|]/);
    expect(decodeScriptName(encodeScriptName(name))).toBe(name);
  });

  it('encodes a slash the way existing workspaces do', () => {
    expect(encodeScriptName('Staff/Example')).toBe('Staff%2FExample');
  });

  it('decodes lower-case codes, which a file manager may produce', () => {
    expect(decodeScriptName('Staff%2fExample')).toBe('Staff/Example');
  });
});

describe('parseScriptPath', () => {
  it('is the inverse of scriptPath', () => {
    const filePath = scriptPath(WORKSPACE, 'weapons', 'Staff/Example');
    expect(parseScriptPath(WORKSPACE, filePath)).toEqual({
      type: 'weapons',
      name: 'Staff/Example',
    });
  });

  it.each([
    ['another folder', 'levels/example.gs2'],
    ['a subfolder', 'weapons/old/Example.gs2'],
    ['another extension', 'weapons/Example.txt'],
    ['an unfinished download', 'weapons/Example.gs2.sync-tmp'],
    ['the type folder itself', 'weapons'],
    ['a path outside the workspace', '../weapons/Example.gs2'],
  ])('rejects %s', (_, relativePath) => {
    expect(parseScriptPath(WORKSPACE, path.join(WORKSPACE, relativePath))).toBeNull();
  });
});

it('turns every line break the server and editors use into \\n', () => {
  expect(normalizeLineBreaks('a\u00A7b\r\nc\rd\ne')).toBe('a\nb\nc\nd\ne');
});
