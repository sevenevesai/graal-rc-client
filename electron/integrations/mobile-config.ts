import { app } from 'electron';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { log } from '../logger';

export interface MobileConfig {
  enabled: boolean;
  port: number;
  /** Bearer token every `/api/*` request must present. */
  token: string;
}

const DEFAULT_MOBILE_PORT = 14851;
const MIN_PORT = 1024;
const MAX_PORT = 65535;

let cached: MobileConfig | null = null;

function configPath(): string {
  return path.join(app.getPath('userData'), 'mobile-server.json');
}

function generateToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function clampPort(port: number): number {
  if (!Number.isFinite(port)) return DEFAULT_MOBILE_PORT;
  return Math.min(MAX_PORT, Math.max(MIN_PORT, Math.floor(port)));
}

function persist(config: MobileConfig): void {
  try {
    fs.writeFileSync(configPath(), JSON.stringify(config, null, 2), 'utf8');
  } catch (error) {
    log(`[Mobile] Could not save config: ${error}`);
  }
}

function load(): MobileConfig {
  let config: MobileConfig = { enabled: false, port: DEFAULT_MOBILE_PORT, token: '' };
  try {
    const parsed = JSON.parse(fs.readFileSync(configPath(), 'utf8'));
    config = {
      enabled: Boolean(parsed.enabled),
      port: clampPort(Number(parsed.port) || DEFAULT_MOBILE_PORT),
      token: typeof parsed.token === 'string' ? parsed.token : '',
    };
  } catch {
    // No saved config yet (first run) or an unreadable one: start from the defaults.
  }
  return config;
}

/** The config always has a token, so the settings page can show it before the server is enabled. */
export function getMobileConfig(): MobileConfig {
  if (cached) return cached;
  cached = load();
  if (!cached.token) {
    cached.token = generateToken();
    persist(cached);
  }
  return cached;
}

export function setMobilePort(port: number): void {
  const config = getMobileConfig();
  config.port = clampPort(port);
  persist(config);
}

export function setMobileEnabledFlag(enabled: boolean): void {
  const config = getMobileConfig();
  config.enabled = enabled;
  persist(config);
}

export function regenerateToken(): string {
  const config = getMobileConfig();
  config.token = generateToken();
  persist(config);
  return config.token;
}
