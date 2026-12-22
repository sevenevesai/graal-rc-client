export interface SavedAccount {
  readonly account: string;
  readonly nickname: string;
  /** Encrypted by the main process. Missing when the password could not be stored safely. */
  readonly encryptedPassword?: string;
}

/** An account as earlier versions stored it, with the password in plain text. */
interface PlainAccount {
  readonly account: string;
  readonly nickname: string;
  readonly password: string;
}

/** Null when encryption is not available. */
export type Encrypt = (password: string) => Promise<string | null>;

const ACCOUNTS_KEY = 'graal-rc-saved-accounts';
const REMEMBER_KEY = 'graal-rc-remember';
/** The oldest format: one account, under keys of its own. */
const LEGACY_ACCOUNT_KEY = 'graal-rc-account';
const LEGACY_PASSWORD_KEY = 'graal-rc-password';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function parseAccount(entry: unknown): SavedAccount | PlainAccount | null {
  if (!isRecord(entry) || typeof entry.account !== 'string' || !entry.account) return null;
  const { account, password, encryptedPassword } = entry;
  const nickname = typeof entry.nickname === 'string' ? entry.nickname : '';
  if (typeof encryptedPassword === 'string') return { account, nickname, encryptedPassword };
  if (typeof password === 'string' && password) return { account, nickname, password };
  return { account, nickname };
}

function readStored(defaultNickname: string): (SavedAccount | PlainAccount)[] {
  const stored = localStorage.getItem(ACCOUNTS_KEY);
  if (stored !== null) {
    try {
      const entries: unknown = JSON.parse(stored);
      if (Array.isArray(entries))
        return entries.map(parseAccount).filter((entry) => entry !== null);
    } catch (error) {
      console.error('Ignoring unreadable saved accounts:', error);
    }
    return [];
  }
  const account = localStorage.getItem(LEGACY_ACCOUNT_KEY);
  if (!account || !isRemembering()) return [];
  const password = localStorage.getItem(LEGACY_PASSWORD_KEY) ?? '';
  return [{ account, nickname: defaultNickname, ...(password && { password }) }];
}

/** Saved accounts without their passwords, to fill the form before anything is decrypted. */
export function listSavedAccounts(defaultNickname: string): SavedAccount[] {
  return readStored(defaultNickname).map((entry) =>
    'password' in entry ? { account: entry.account, nickname: entry.nickname } : entry,
  );
}

export function storeAccounts(accounts: readonly SavedAccount[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

/**
 * Replace every password stored in plain text by its encrypted form, and remove it when it cannot
 * be encrypted. `lostPasswords` lists the accounts whose password is gone. Safe to repeat.
 */
export async function secureStoredPasswords(
  encrypt: Encrypt,
  defaultNickname: string,
): Promise<{ accounts: SavedAccount[]; lostPasswords: string[] }> {
  const stored = readStored(defaultNickname);
  const lostPasswords: string[] = [];
  const accounts: SavedAccount[] = [];
  for (const entry of stored) {
    if (!('password' in entry)) {
      accounts.push(entry);
      continue;
    }
    const { account, nickname, password } = entry;
    const encryptedPassword = await encrypt(password);
    if (encryptedPassword === null) {
      lostPasswords.push(account);
      accounts.push({ account, nickname });
    } else {
      accounts.push({ account, nickname, encryptedPassword });
    }
  }

  if (stored.length > 0) storeAccounts(accounts);
  localStorage.removeItem(LEGACY_ACCOUNT_KEY);
  localStorage.removeItem(LEGACY_PASSWORD_KEY);
  return { accounts, lostPasswords };
}

/** Add or replace an account. The most recently used one comes first and fills the form. */
export function withAccount(accounts: readonly SavedAccount[], used: SavedAccount): SavedAccount[] {
  return [used, ...accounts.filter(({ account }) => account !== used.account)];
}

export function isRemembering(): boolean {
  return localStorage.getItem(REMEMBER_KEY) === 'true';
}

export function startRemembering(): void {
  localStorage.setItem(REMEMBER_KEY, 'true');
}
