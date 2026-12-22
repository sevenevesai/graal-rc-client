import { describe, expect, it } from 'vitest';
import {
  bytesToBase64,
  decodeText,
  encodeText,
} from '../../src/features/file-browser/file-content';

describe('file content', () => {
  it('encodes files larger than one chunk', () => {
    const bytes = Uint8Array.from({ length: 100_000 }, (_, i) => i % 256);
    expect(bytesToBase64(bytes)).toBe(Buffer.from(bytes).toString('base64'));
  });

  it('saves text of any encoding back byte for byte', () => {
    const utf8 = Buffer.from('caf\u00e9 \u2014 \u00a7', 'utf8').toString('base64');
    expect(encodeText(decodeText(utf8))).toBe(utf8);
  });

  it('names the character that cannot be saved', () => {
    expect(() => encodeText('a \u2014 b')).toThrow('\u2014');
  });
});
