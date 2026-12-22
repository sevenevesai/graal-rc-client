import { invoke } from '../../lib/ipc';

/** Null when the operating system offers no secure storage. */
export async function encryptPassword(password: string): Promise<string | null> {
  const result = await invoke('credentials-encrypt', { password });
  if (result.success) return result.encrypted;
  console.warn('Could not encrypt a password:', result.error);
  return null;
}

/** Null when it was encrypted by another user or computer, or the system's key was reset. */
export async function decryptPassword(encrypted: string): Promise<string | null> {
  const result = await invoke('credentials-decrypt', { encrypted });
  if (result.success) return result.password;
  console.warn('Could not decrypt a saved password:', result.error);
  return null;
}
