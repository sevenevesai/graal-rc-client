import { describe, expect, it } from 'vitest';
import { CommaTextConverter } from '../../electron/protocol/util/comma-text';

const converter = new CommaTextConverter();

describe('CommaTextConverter', () => {
  it('quotes every line and doubles embedded quotes', () => {
    expect(converter.convertToCommaText('one\r\ntwo "2", 3')).toBe('"one","two ""2"", 3"');
  });

  it.each(['', 'one', 'one\r\ntwo', '\r\none\r\n\r\ntwo', 'a "b" c', '"', '","', 'x,y'])(
    'round-trips %j',
    (text) => {
      expect(converter.convertToString(converter.convertToCommaText(text))).toBe(text);
    },
  );

  it('accepts unquoted values and a comma at the end', () => {
    expect(converter.convertToString('one,"two, too",three')).toBe('one\r\ntwo, too\r\nthree');
    expect(converter.convertToString('"one","two",')).toBe('one\r\ntwo');
  });

  it('removes line breaks inside a quoted value', () => {
    expect(converter.convertToString('"one\ntwo","three"')).toBe('onetwo\r\nthree');
  });
});
