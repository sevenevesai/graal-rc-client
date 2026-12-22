import { app, type BrowserWindow } from 'electron';
import path from 'node:path';

// Vite bundles the main process into dist-electron/, so __dirname is that folder in every module.
const APP_ROOT = path.join(__dirname, '..');
const DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL'];

export const preloadPath = path.join(__dirname, 'preload.js');

export function iconPath(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'icon.png')
    : path.join(APP_ROOT, 'build', 'icon.png');
}

export function loadRenderer(window: BrowserWindow, params?: URLSearchParams): Promise<void> {
  const query = params?.toString() ?? '';
  if (DEV_SERVER_URL) return window.loadURL(query ? `${DEV_SERVER_URL}?${query}` : DEV_SERVER_URL);
  return window.loadFile(path.join(APP_ROOT, 'dist', 'index.html'), { search: query });
}
