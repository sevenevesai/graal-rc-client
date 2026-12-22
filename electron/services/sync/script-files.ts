import path from 'node:path';
import { ScriptType } from '../../../shared/sync';

export const SCRIPT_TYPES = Object.values(ScriptType);
const SCRIPT_EXTENSION = '.gs2';

/** Script names may hold characters that file names cannot, `/` above all. */
const RESERVED_CHARACTERS = /[%/\\:*?"<>|]/g;
const ENCODED_CHARACTERS = /%(25|2F|5C|3A|2A|3F|22|3C|3E|7C)/gi;

export function encodeScriptName(name: string): string {
  return name.replace(
    RESERVED_CHARACTERS,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function decodeScriptName(fileName: string): string {
  return fileName.replace(ENCODED_CHARACTERS, (_, code: string) =>
    String.fromCharCode(parseInt(code, 16)),
  );
}

export function scriptPath(workspacePath: string, type: ScriptType, name: string): string {
  return path.join(workspacePath, type, encodeScriptName(name) + SCRIPT_EXTENSION);
}

/**
 * The script a workspace file belongs to. Null for anything but `<type>/<name>.gs2`: folder
 * watchers also report subfolders and the temporary files of editors.
 */
export function parseScriptPath(
  workspacePath: string,
  filePath: string,
): { type: ScriptType; name: string } | null {
  const [folder, fileName, ...deeper] = path.relative(workspacePath, filePath).split(path.sep);
  const type = SCRIPT_TYPES.find((candidate) => candidate === folder.toLowerCase());
  if (!type || !fileName?.endsWith(SCRIPT_EXTENSION) || deeper.length > 0) return null;
  return { type, name: decodeScriptName(fileName.slice(0, -SCRIPT_EXTENSION.length)) };
}

/** Script text with `\n` line endings. The server sends `§` for a line break. */
export function normalizeLineBreaks(script: string): string {
  return script.replace(/\u00A7|\r\n?/g, '\n');
}
