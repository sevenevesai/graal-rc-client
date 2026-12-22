import { BrowserWindow } from 'electron';
import type { ScriptKind } from '../../shared/scripts';
import { instrumentWebContents } from '../perf/perf-session';
import { iconPath, loadRenderer, preloadPath } from './paths';
import { windows } from './windows';

const TITLES: Record<ScriptKind, string> = { weapon: 'Weapon', class: 'Class', npc: 'NPC' };
const CLOSE_FLAG_MS = 1000;

/** Open a script editor in its own window. Returns the popup id used in later IPC calls. */
export function openScriptPopup(request: {
  type: ScriptKind;
  name: string;
  x?: number;
  y?: number;
}): string {
  const { type, name, x, y } = request;
  const popupId = `${type}-${name}-${Date.now()}`;
  const popup = new BrowserWindow({
    width: 800,
    height: 600,
    x,
    y,
    frame: false,
    icon: iconPath(),
    title: `${TITLES[type]}: ${name}`,
    webPreferences: { preload: preloadPath },
  });
  popup.setMenu(null);
  // The page's own <title> would replace the script name in the taskbar.
  popup.on('page-title-updated', (event) => event.preventDefault());
  instrumentWebContents(popup.webContents, `popup:${popupId}`);
  windows.popups.set(popupId, popup);

  const markClosing = () => {
    windows.closingPopup = true;
    windows.lastPopupClose = Date.now();
  };
  popup.webContents.on('destroyed', markClosing);
  popup.on('closed', () => {
    markClosing();
    windows.popups.delete(popupId);
    setTimeout(() => {
      windows.closingPopup = false;
    }, CLOSE_FLAG_MS);
  });

  void loadRenderer(popup, new URLSearchParams({ popup: type, name, id: popupId }));
  return popupId;
}
