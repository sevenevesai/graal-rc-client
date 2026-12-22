import { useEffect, useRef, useState } from 'react';
import { useStableCallback } from '../../lib/use-stable-callback';
import { decryptPassword, encryptPassword } from './credentials';
import {
  isRemembering,
  listSavedAccounts,
  secureStoredPasswords,
  startRemembering,
  storeAccounts,
  withAccount,
  type SavedAccount,
} from './saved-accounts';

interface LoginFields {
  readonly account: string;
  readonly password: string;
  readonly nickname: string;
  readonly remember: boolean;
}

function initialFields(saved: SavedAccount | undefined, defaultNickname: string): LoginFields {
  return {
    account: saved?.account ?? '',
    password: '',
    nickname: saved?.nickname ?? defaultNickname,
    remember: isRemembering() || saved !== undefined,
  };
}

function lostPasswordNotice(accounts: readonly string[]): string {
  return (
    `This system has no secure storage for passwords, so the password of ${accounts.join(', ')} ` +
    'is not saved. You will have to enter it each time.'
  );
}

/** The login form and the accounts it remembers. */
export function useLoginForm(defaultNickname: string) {
  const [accounts, setAccounts] = useState(() => listSavedAccounts(defaultNickname));
  const [fields, setFields] = useState(() => initialFields(accounts[0], defaultNickname));
  /** Something the user should know about their saved passwords. */
  const [notice, setNotice] = useState<string | null>(null);
  const securing = useRef<Promise<void>>();

  /** Fill in a saved password, unless the user typed one or moved on to another account. */
  const fillPassword = useStableCallback(async ({ account, encryptedPassword }: SavedAccount) => {
    if (!encryptedPassword) return;
    const password = await decryptPassword(encryptedPassword);
    if (password === null) {
      setNotice(`The saved password of ${account} can no longer be read. Please enter it again.`);
      return;
    }
    setFields((prev) =>
      prev.account === account && prev.password === '' ? { ...prev, password } : prev,
    );
  });

  useEffect(() => {
    const secure = async () => {
      const { accounts: secured, lostPasswords } = await secureStoredPasswords(
        encryptPassword,
        defaultNickname,
      );
      setAccounts(secured);
      if (lostPasswords.length > 0) setNotice(lostPasswordNotice(lostPasswords));
      if (secured.length > 0) await fillPassword(secured[0]);
    };
    // Once per app start; StrictMode runs effects twice.
    securing.current ??= secure();
  }, [defaultNickname, fillPassword]);

  const changeAccounts = useStableCallback((change: (prev: SavedAccount[]) => SavedAccount[]) => {
    const next = change(accounts);
    setAccounts(next);
    storeAccounts(next);
  });

  return {
    fields,
    accounts,
    notice,
    dismissNotice: useStableCallback(() => setNotice(null)),
    change: useStableCallback((changed: Partial<LoginFields>) =>
      setFields((prev) => ({ ...prev, ...changed })),
    ),
    select: useStableCallback((saved: SavedAccount) => {
      const { account, nickname } = saved;
      setFields((prev) => ({ ...prev, account, nickname, password: '' }));
      void fillPassword(saved);
    }),
    forget: useStableCallback((account: string) =>
      changeAccounts((prev) => prev.filter((saved) => saved.account !== account)),
    ),
    /** Save the account in the form, if the user asked for that. */
    remember: useStableCallback(async (): Promise<void> => {
      const { account, password, nickname, remember } = fields;
      if (!remember) return;
      await securing.current;
      const encryptedPassword = password ? await encryptPassword(password) : null;
      if (password && encryptedPassword === null) setNotice(lostPasswordNotice([account]));
      const saved = {
        account,
        nickname,
        ...(encryptedPassword !== null && { encryptedPassword }),
      };
      changeAccounts((prev) => withAccount(prev, saved));
      startRemembering();
    }),
  };
}

export type LoginForm = ReturnType<typeof useLoginForm>;
