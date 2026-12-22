import { useEffect, useState } from 'react';
import { useStableCallback } from './use-stable-callback';
import { errorMessage, useRemoteData } from './use-remote-data';

const SAVED_BADGE_MS = 3000;

interface RemoteDraftOptions<T> {
  /** Both reject to report a failure. */
  load: () => Promise<T>;
  save: (draft: T) => Promise<void>;
  isEqual?: (a: T, b: T) => boolean;
  /** Show what the server made of the draft instead of assuming it was stored as sent. */
  reloadAfterSave?: boolean;
  /** A copy fetched earlier, for components that remount. */
  initial?: T | null;
  /** Called with every copy known to match the server: after a load and after a save. */
  onSynced?: (value: T) => void;
}

export interface RemoteDraft<T> {
  /** The edited copy; null until the first successful load, so nothing unread can be saved. */
  draft: T | null;
  setDraft: (draft: T) => void;
  /** The server's copy as last loaded or saved. */
  saved: T | null;
  isModified: boolean;
  isLoading: boolean;
  isSaving: boolean;
  /** True for a moment after a save. */
  wasJustSaved: boolean;
  loadError: string | null;
  saveError: string | null;
  dismissSaveError: () => void;
  /** Stable. Discards the draft. */
  load: () => Promise<void>;
  save: () => Promise<void>;
}

/** An editable copy of a server value: load it, change the draft, save it back. */
export function useRemoteDraft<T>({
  load,
  save,
  isEqual = Object.is,
  reloadAfterSave = false,
  initial = null,
  onSynced,
}: RemoteDraftOptions<T>): RemoteDraft<T> {
  const [draft, setDraft] = useState<T | null>(initial);
  const [isSaving, setIsSaving] = useState(false);
  const [wasJustSaved, setWasJustSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const remote = useRemoteData(load, {
    initial,
    onLoaded: (value) => {
      setDraft(value);
      setSaveError(null);
      onSynced?.(value);
    },
  });

  useEffect(() => {
    if (!wasJustSaved) return;
    const timer = setTimeout(() => setWasJustSaved(false), SAVED_BADGE_MS);
    return () => clearTimeout(timer);
  }, [wasJustSaved]);

  const saveDraft = useStableCallback(async () => {
    if (draft === null || isSaving) return;
    setIsSaving(true);
    setSaveError(null);
    setWasJustSaved(false);
    try {
      await save(draft);
      setWasJustSaved(true);
      if (reloadAfterSave) {
        await remote.load();
      } else {
        remote.setData(draft);
        onSynced?.(draft);
      }
    } catch (e) {
      setSaveError(errorMessage(e));
    } finally {
      setIsSaving(false);
    }
  });

  return {
    draft,
    setDraft,
    saved: remote.data,
    isModified: draft !== null && remote.data !== null && !isEqual(draft, remote.data),
    isLoading: remote.isLoading,
    isSaving,
    wasJustSaved,
    loadError: remote.error,
    saveError,
    dismissSaveError: () => setSaveError(null),
    load: remote.load,
    save: saveDraft,
  };
}
