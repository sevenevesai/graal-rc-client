import type { MassPmHandling } from '../../shared/preferences';

/** Settings the renderer owns and pushes to the main process, which only acts on them. */
export const preferences: {
  minimizeToTray: boolean;
  massPmHandling: MassPmHandling;
  pmNotifications: boolean;
} = {
  minimizeToTray: false,
  massPmHandling: 'allow',
  pmNotifications: true,
};
