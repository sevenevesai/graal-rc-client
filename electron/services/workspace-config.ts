import * as fs from 'node:fs';
import path from 'node:path';
import { log } from '../logger';

/** Folder inside a sync workspace that holds the settings of sync, automation and git. */
const CONFIG_DIR = '.graal-sync';

export function workspaceConfigPath(workspacePath: string, fileName: string): string {
  return path.join(workspacePath, CONFIG_DIR, fileName);
}

export function hasWorkspaceConfig(workspacePath: string, fileName: string): boolean {
  return fs.existsSync(workspaceConfigPath(workspacePath, fileName));
}

/** The parsed file, or null when it is missing or unreadable, so callers start from defaults. */
export function readWorkspaceConfig(workspacePath: string, fileName: string): unknown {
  const configPath = workspaceConfigPath(workspacePath, fileName);
  try {
    if (hasWorkspaceConfig(workspacePath, fileName))
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  } catch (error) {
    log(`[Workspace] Could not read ${configPath}: ${error}`);
  }
  return null;
}

export function writeWorkspaceConfig(
  workspacePath: string,
  fileName: string,
  config: object,
): void {
  const configPath = workspaceConfigPath(workspacePath, fileName);
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
}
