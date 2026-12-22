import { app, Menu, nativeImage, Tray } from 'electron';
import { appLifecycle } from './lifecycle';
import { iconPath } from './paths';
import { focusMainWindow } from './windows';

const APP_NAME = 'Graal RC';

let tray: Tray | null = null;

export function createTray(): void {
  tray = new Tray(nativeImage.createFromPath(iconPath()).resize({ width: 16, height: 16 }));
  tray.setToolTip(APP_NAME);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: `Show ${APP_NAME}`, click: focusMainWindow },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          appLifecycle.quitting = true;
          app.quit();
        },
      },
    ]),
  );
  tray.on('double-click', focusMainWindow);
}

export function setTrayStatus(serverName?: string, playerCount?: number): void {
  if (!serverName) tray?.setToolTip(APP_NAME);
  else if (playerCount === undefined) tray?.setToolTip(serverName);
  else tray?.setToolTip(`${serverName}: ${playerCount} players`);
}
