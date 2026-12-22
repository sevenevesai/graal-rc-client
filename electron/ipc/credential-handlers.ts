import { safeStorage } from 'electron';
import { defineHandlers } from './define-handlers';
import { attempt } from './results';

/**
 * Whether the operating system keeps the encryption key. Without a keyring, Linux falls back to a
 * password that is hardcoded in Chromium, which would only look like encryption.
 */
function hasSecureStorage(): boolean {
  if (!safeStorage.isEncryptionAvailable()) return false;
  return process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text';
}

/**
 * Saved passwords live in the renderer's localStorage, encrypted with a key that belongs to the
 * operating system user. Another user or computer cannot decrypt them.
 */
export const credentialHandlers = defineHandlers({
  'credentials-encrypt': ({ password }: { password: string }) =>
    attempt(() => {
      if (!hasSecureStorage()) throw new Error('This system has no secure storage');
      return { encrypted: safeStorage.encryptString(password).toString('base64') };
    }),

  'credentials-decrypt': ({ encrypted }: { encrypted: string }) =>
    attempt(() => ({ password: safeStorage.decryptString(Buffer.from(encrypted, 'base64')) })),
});
