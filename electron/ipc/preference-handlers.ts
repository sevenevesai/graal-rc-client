import type { MassPmHandling } from '../../shared/preferences';
import { preferences } from '../session/preferences';
import { defineHandlers } from './define-handlers';

export const preferenceHandlers = defineHandlers({
  'set-minimize-to-tray': ({ enabled }: { enabled: boolean }) => {
    preferences.minimizeToTray = enabled;
  },
  'set-mass-pm-handling': ({ setting }: { setting: MassPmHandling }) => {
    preferences.massPmHandling = setting;
  },
  'set-pm-notifications': ({ enabled }: { enabled: boolean }) => {
    preferences.pmNotifications = enabled;
  },
});
