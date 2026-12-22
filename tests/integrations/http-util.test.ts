import { Readable } from 'node:stream';
import type * as http from 'node:http';
import { describe, expect, it } from 'vitest';
import {
  HttpError,
  MAX_BODY_BYTES,
  compilePattern,
  intParam,
  readJsonBody,
} from '../../electron/integrations/http-util';

const request = (body: string) =>
  Object.assign(Readable.from([Buffer.from(body)]), {
    destroy: () => undefined,
  }) as unknown as http.IncomingMessage;

describe('readJsonBody', () => {
  it('parses an object and treats an empty body as {}', async () => {
    expect(await readJsonBody(request('{"a":1}'))).toEqual({ a: 1 });
    expect(await readJsonBody(request(''))).toEqual({});
  });

  it('rejects invalid JSON and non-objects with a 400', async () => {
    await expect(readJsonBody(request('{'))).rejects.toMatchObject({ status: 400 });
    await expect(readJsonBody(request('[1]'))).rejects.toMatchObject({ status: 400 });
  });

  it('rejects a body over the limit with a 413', async () => {
    const big = request('x'.repeat(MAX_BODY_BYTES + 1));
    await expect(readJsonBody(big)).rejects.toMatchObject({ status: 413 });
  });
});

describe('compilePattern', () => {
  it('is case-insensitive', () => {
    expect(compilePattern('abc').test('xABCx')).toBe(true);
  });

  it('turns an invalid regex into a 400', () => {
    expect(() => compilePattern('(')).toThrow(HttpError);
    try {
      compilePattern('(');
    } catch (error) {
      expect((error as HttpError).status).toBe(400);
    }
  });
});

describe('intParam', () => {
  it('returns undefined for absent or malformed values', () => {
    const params = new URLSearchParams('a=5&b=x');
    expect(intParam(params, 'a')).toBe(5);
    expect(intParam(params, 'b')).toBeUndefined();
    expect(intParam(params, 'c')).toBeUndefined();
  });
});
