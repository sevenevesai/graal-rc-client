import { describe, expect, it } from 'vitest';
import { commaTextToPlain, plainToCommaText } from '../../src/lib/comma-text';

describe('commaTextToPlain', () => {
  it('turns quoted entries into lines', () => {
    expect(commaTextToPlain('"name=My Server","language=English"')).toBe(
      'name=My Server\nlanguage=English',
    );
  });

  it('unescapes doubled quotes and keeps quoted commas', () => {
    expect(commaTextToPlain('"say ""hi, all"""')).toBe('say "hi, all"');
  });

  it('keeps empty lines', () => {
    expect(commaTextToPlain('"a","","b",""')).toBe('a\n\nb\n');
  });

  it('accepts unquoted entries and a trailing comma', () => {
    expect(commaTextToPlain('a,"b",')).toBe('a\nb');
  });

  it('drops line breaks inside an entry', () => {
    expect(commaTextToPlain('"a\r\nb"')).toBe('ab');
  });

  it('keeps the text of an entry that is never closed', () => {
    expect(commaTextToPlain('"a","b,c')).toBe('a\nb,c');
  });

  it('is empty for empty input', () => {
    expect(commaTextToPlain('')).toBe('');
  });
});

describe('plainToCommaText', () => {
  it('quotes every line, doubling quotes and dropping carriage returns', () => {
    expect(plainToCommaText('a\r\nsay "hi"\n')).toBe('"a","say ""hi""",""');
  });

  it('round-trips', () => {
    const text = '# comment, with comma\n\nlevel   *.nw\n"quoted"\n';
    expect(commaTextToPlain(plainToCommaText(text))).toBe(text);
  });
});
