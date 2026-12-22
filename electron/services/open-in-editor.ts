import { exec } from 'node:child_process';
import * as fs from 'node:fs';
import path from 'node:path';
import { log } from '../logger';

/** Command-line launchers of editors that can open a folder, by their id in the settings. */
const EDITOR_COMMANDS: Record<string, string> = {
  code: 'code',
  cursor: 'cursor',
  zed: 'zed',
  webstorm: 'webstorm',
  idea: 'idea',
  atom: 'atom',
};

export interface OpenInEditorRequest {
  readonly path: string;
  /** A key of EDITOR_COMMANDS, or `custom`. */
  readonly editor: string;
  /** A command line for `custom`, which may contain arguments. */
  readonly customCommand?: string;
}

/**
 * Start an external editor in a folder. This needs a shell: custom commands may contain arguments,
 * and on Windows most editors are `.cmd` files. The folder travels in an environment variable, so
 * characters such as `&` or `$` in its name are never parsed as part of the command.
 */
export function openInEditor({ path: folder, editor, customCommand }: OpenInEditorRequest): void {
  const command = editor === 'custom' ? customCommand : EDITOR_COMMANDS[editor];
  if (!command) throw new Error('No editor configured');
  if (!fs.existsSync(folder)) throw new Error(`Folder not found: ${folder}`);

  const reference = process.platform === 'win32' ? '%GRAAL_FOLDER%' : '$GRAAL_FOLDER';
  exec(
    `${command} "${reference}"`,
    { env: { ...process.env, GRAAL_FOLDER: path.resolve(folder) }, windowsHide: true },
    (error) => {
      if (error) log(`[Editor] ${command} failed: ${error.message}`);
    },
  );
}
