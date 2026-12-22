import { app, screen, type BrowserWindow } from 'electron';
import * as fs from 'node:fs';
import path from 'node:path';
import { log } from '../logger';

interface WindowState {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly isMaximized?: boolean;
}

const MIN_WIDTH = 800;
const MIN_HEIGHT = 600;
const SAVE_DELAY_MS = 500;

/** Server whose layout is being recorded, or null on the login screen. */
let trackedServer: string | null = null;

const storePath = () => path.join(app.getPath('userData'), 'window-states.json');

function load(): Record<string, WindowState> {
  try {
    if (fs.existsSync(storePath())) return JSON.parse(fs.readFileSync(storePath(), 'utf-8'));
  } catch (error) {
    log(`[WindowState] Could not load: ${error}`);
  }
  return {};
}

function save(window: BrowserWindow): void {
  if (!trackedServer || window.isDestroyed()) return;
  const isMaximized = window.isMaximized();
  // Normal bounds, so un-maximizing after a restart goes back to the size the user had.
  const { x, y, width, height } = window.getNormalBounds();
  const states = { ...load(), [trackedServer]: { x, y, width, height, isMaximized } };
  try {
    fs.writeFileSync(storePath(), JSON.stringify(states, null, 2));
  } catch (error) {
    log(`[WindowState] Could not save: ${error}`);
  }
}

/** Save the window's bounds as the user changes them. Returns an immediate save, for shutdown. */
export function trackWindowState(window: BrowserWindow): () => void {
  let timer: NodeJS.Timeout | undefined;
  const saveNow = () => {
    clearTimeout(timer);
    save(window);
  };
  const saveSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(saveNow, SAVE_DELAY_MS);
  };
  window.on('resize', saveSoon);
  window.on('move', saveSoon);
  window.on('maximize', saveSoon);
  window.on('unmaximize', saveSoon);
  return saveNow;
}

function isUsable(state: WindowState): boolean {
  if (state.width < MIN_WIDTH || state.height < MIN_HEIGHT) return false;
  const centerX = state.x + state.width / 2;
  const centerY = state.y + state.height / 2;
  // A monitor that was unplugged since would leave the window out of reach.
  return screen
    .getAllDisplays()
    .some(
      ({ bounds }) =>
        centerX >= bounds.x &&
        centerX < bounds.x + bounds.width &&
        centerY >= bounds.y &&
        centerY < bounds.y + bounds.height,
    );
}

/** Apply the layout last used on a server and start recording changes for it. */
export function restoreWindowState(
  window: BrowserWindow,
  serverName: string,
  defaults: { width: number; height: number },
): boolean {
  trackedServer = serverName;
  window.setResizable(true);
  const state = load()[serverName];
  if (!state || !isUsable(state)) {
    window.setSize(defaults.width, defaults.height);
    window.center();
    return false;
  }
  window.setBounds({ x: state.x, y: state.y, width: state.width, height: state.height });
  if (state.isMaximized) window.maximize();
  return true;
}

export function stopTrackingWindowState(window: BrowserWindow | null): void {
  if (window) save(window);
  trackedServer = null;
}
