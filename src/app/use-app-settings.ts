import { useEffect, useLayoutEffect, useState } from 'react';
import {
  applyAppearance,
  loadSettings,
  saveSettings,
  type AppSettings,
} from '../features/settings/app-settings';
import { applyCustomCssContent, injectCustomCss, removeCustomCss } from '../lib/custom-css';
import { invoke, onEvent } from '../lib/ipc';
import { useStableCallback } from '../lib/use-stable-callback';
import { APP_TITLE } from './app-title';

/** The user's settings, kept in effect in this window and in the main process. */
export function useAppSettings() {
  const [settings, setSettings] = useState(loadSettings);

  // Later changes are applied by the settings dialog, which also previews them.
  useLayoutEffect(() => applyAppearance(loadSettings()), []);
  useCustomCss(settings.customCssEnabled);
  useMainProcessSettings(settings);

  return {
    settings,
    /** Take over settings the dialog has already stored. */
    setSettings,
    updateSettings: useStableCallback((changed: Partial<AppSettings>) => {
      const next = { ...settings, ...changed };
      saveSettings(next);
      setSettings(next);
    }),
  };
}

function useCustomCss(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      removeCustomCss();
      return;
    }
    void injectCustomCss();
    void invoke('custom-css-start-watching');
    const unsubscribe = onEvent('custom-css-changed', ({ content }) => {
      applyCustomCssContent(content);
    });
    return () => {
      unsubscribe();
      void invoke('custom-css-stop-watching');
    };
  }, [enabled]);
}

/** Settings the main process acts on. It does not store them, so they are sent on every start. */
function useMainProcessSettings(settings: AppSettings): void {
  const {
    accentColor,
    minimizeToTray,
    massPmHandling,
    pmNotifications,
    autoDownloadUpdates: autoDownload,
    checkUpdatesOnStart: checkOnStartup,
    levelEditorExtraImagesFolder: extraFolder,
  } = settings;

  useEffect(() => {
    void invoke('mobile-set-appearance', { accent: accentColor, title: APP_TITLE });
  }, [accentColor]);
  useEffect(() => {
    void invoke('set-minimize-to-tray', { enabled: minimizeToTray });
  }, [minimizeToTray]);
  useEffect(() => {
    void invoke('set-mass-pm-handling', { setting: massPmHandling });
  }, [massPmHandling]);
  useEffect(() => {
    void invoke('set-pm-notifications', { enabled: pmNotifications });
  }, [pmNotifications]);
  useEffect(() => {
    void invoke('updater-set-settings', { autoDownload, checkOnStartup });
  }, [autoDownload, checkOnStartup]);
  // Indexes the images on disk that the level editor shows for NPCs.
  useEffect(() => {
    void invoke('local-image-cache-init', { extraFolder });
  }, [extraFolder]);
}
