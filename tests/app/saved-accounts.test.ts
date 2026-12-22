import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  listSavedAccounts,
  secureStoredPasswords,
  withAccount,
  type Encrypt,
} from '../../src/features/connect/saved-accounts';

const ACCOUNTS_KEY = 'graal-rc-saved-accounts';

let stored: Map<string, string>;
const encrypt: Encrypt = (password) => Promise.resolve(`encrypted(${password.length})`);
const noEncryption: Encrypt = () => Promise.resolve(null);
const allStoredText = () => [...stored.values()].join('\n');

beforeEach(() => {
  stored = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
});

describe('secureStoredPasswords', () => {
  it('encrypts passwords that were stored in plain text', async () => {
    stored.set(
      ACCOUNTS_KEY,
      JSON.stringify([
        { account: 'player1', password: 'hunter2', nickname: 'One' },
        { account: 'player2', password: '', nickname: '' },
      ]),
    );
    const { accounts, lostPasswords } = await secureStoredPasswords(encrypt, '');
    expect(accounts).toEqual([
      { account: 'player1', nickname: 'One', encryptedPassword: 'encrypted(7)' },
      { account: 'player2', nickname: '' },
    ]);
    expect(lostPasswords).toEqual([]);
    expect(allStoredText()).not.toContain('hunter2');
    expect(listSavedAccounts('')).toEqual(accounts);
  });

  it('leaves encrypted passwords alone, so it can run on every start', async () => {
    stored.set(ACCOUNTS_KEY, JSON.stringify([{ account: 'player1', password: 'a', nickname: '' }]));
    const first = await secureStoredPasswords(encrypt, '');
    const again = vi.fn(encrypt);
    expect(await secureStoredPasswords(again, '')).toEqual(first);
    expect(again).not.toHaveBeenCalled();
  });

  it('keeps the account but not the password without encryption', async () => {
    stored.set(
      ACCOUNTS_KEY,
      JSON.stringify([{ account: 'player1', password: 'hunter2', nickname: 'One' }]),
    );
    const { accounts, lostPasswords } = await secureStoredPasswords(noEncryption, '');
    expect(accounts).toEqual([{ account: 'player1', nickname: 'One' }]);
    expect(lostPasswords).toEqual(['player1']);
    expect(allStoredText()).not.toContain('hunter2');
  });

  it('takes over the single account of the oldest format', async () => {
    stored.set('graal-rc-account', 'player1');
    stored.set('graal-rc-password', 'hunter2');
    stored.set('graal-rc-remember', 'true');
    expect(listSavedAccounts('Nick')).toEqual([{ account: 'player1', nickname: 'Nick' }]);
    const { accounts } = await secureStoredPasswords(encrypt, 'Nick');
    expect(accounts).toEqual([
      { account: 'player1', nickname: 'Nick', encryptedPassword: 'encrypted(7)' },
    ]);
    expect(allStoredText()).not.toContain('hunter2');
    expect(stored.get('graal-rc-remember')).toBe('true');
  });

  it('removes an old plain-text password that a newer format left behind', async () => {
    stored.set(ACCOUNTS_KEY, '[]');
    stored.set('graal-rc-password', 'hunter2');
    expect((await secureStoredPasswords(encrypt, '')).accounts).toEqual([]);
    expect(allStoredText()).not.toContain('hunter2');
  });

  it('survives unreadable data', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    stored.set(ACCOUNTS_KEY, '{broken');
    expect((await secureStoredPasswords(encrypt, '')).accounts).toEqual([]);
    stored.set(ACCOUNTS_KEY, JSON.stringify([null, 3, { nickname: 'no account' }]));
    expect(listSavedAccounts('')).toEqual([]);
    consoleError.mockRestore();
  });
});

describe('withAccount', () => {
  it('moves a used account to the front and replaces its entry', () => {
    const accounts = [
      { account: 'player1', nickname: 'One' },
      { account: 'player2', nickname: 'Two' },
    ];
    expect(withAccount(accounts, { account: 'player2', nickname: 'New' })).toEqual([
      { account: 'player2', nickname: 'New' },
      { account: 'player1', nickname: 'One' },
    ]);
  });
});
