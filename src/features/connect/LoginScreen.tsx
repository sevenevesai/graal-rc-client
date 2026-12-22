import { useState } from 'react';
import { Button, PasswordInput, Stack, Text, TextInput } from '@mantine/core';
import { TitleBar } from '../../app/TitleBar';
import { CyclingBackground } from '../../components/CyclingBackground';
import { SavedAccountPicker } from './SavedAccountPicker';
import type { LoginForm } from './use-login-form';

interface LoginScreenProps {
  readonly form: LoginForm;
  /** Resolves to an error message, or null when the login worked. */
  readonly onLogIn: () => Promise<string | null>;
}

const INPUT_CLASS_NAMES = {
  label: 'text-slate-300',
  input: 'bg-slate-800/50 border-slate-600 text-white placeholder-slate-500 focus:border-primary',
};

export function LoginScreen({ form, onLogIn }: LoginScreenProps) {
  const { fields, change } = form;
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const logIn = async () => {
    setIsLoggingIn(true);
    setError(null);
    try {
      setError(await onLogIn());
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center">
      <CyclingBackground />
      <TitleBar showMinimize={false} />
      <div className="absolute inset-0 bg-black/20 -z-[5]" />

      <div className="relative z-10 w-full max-w-sm mx-4">
        <div className="backdrop-blur-sm bg-slate-900/60 border border-slate-700/50 rounded-xl p-8 shadow-2xl">
          <Stack>
            <TextInput
              label="Nickname"
              value={fields.nickname}
              onChange={(e) => change({ nickname: e.currentTarget.value })}
              placeholder={fields.account || 'Display name (optional)'}
              classNames={INPUT_CLASS_NAMES}
            />
            <SavedAccountPicker
              value={fields.account}
              inputClassNames={INPUT_CLASS_NAMES}
              accounts={form.accounts}
              onChange={(account) => change({ account })}
              onSelect={form.select}
              onForget={form.forget}
            />
            <PasswordInput
              label="Password"
              value={fields.password}
              onChange={(e) => change({ password: e.currentTarget.value })}
              placeholder="Password"
              classNames={{ ...INPUT_CLASS_NAMES, innerInput: 'text-white' }}
            />
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={fields.remember}
                onChange={(e) => change({ remember: e.target.checked })}
                className="w-4 h-4 rounded border-slate-600 bg-slate-800/50 text-primary focus:ring-primary cursor-pointer"
              />
              <span className="text-sm text-slate-400">Remember me</span>
            </label>
            <Button
              onClick={() => void logIn()}
              loading={isLoggingIn}
              color="green"
              size="md"
              className="mt-2"
            >
              Login
            </Button>
            {error && (
              <Text size="xs" c="red" ta="center">
                Login failed: {error}
              </Text>
            )}
          </Stack>
        </div>
      </div>
    </div>
  );
}
