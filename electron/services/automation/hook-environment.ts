/** Folders the user picked on this computer. Changing a character would point at another path. */
const LOCAL_PATH_VARIABLES = new Set(['GRAAL_WORKSPACE', 'GRAAL_BACKUP_PATH']);

/**
 * Double quotes, and the characters Windows turns into one when a program reads its arguments in
 * the ANSI code page (curl does).
 */
const DOUBLE_QUOTES = /["\u02BA\u2033\u2036\u201C-\u201F\u301D-\u301F\uFF02]|\u030E/g;

const CMD_REPLACEMENTS: Record<string, string> = {
  '&': '+',
  '|': '/',
  '<': '[',
  '>': ']',
  '(': '[',
  ')': ']',
  '^': '_',
  '%': '_',
  '!': '.',
};

/**
 * Text that cmd.exe treats as plain text, inside or outside double quotes.
 *
 * cmd.exe expands `%NAME%` before it parses the command line. Chat, nicknames and script names are
 * written by other people, so a message such as `hi" & del *` would otherwise run as a command on
 * the user's computer. Escaping cannot fix this, because the right escape depends on whether the
 * hook quotes the variable. The unsafe characters become similar harmless ones instead.
 */
export function inertForCmd(text: string): string {
  return (
    text
      .replace(DOUBLE_QUOTES, "'")
      .replace(/[&|<>()^%!]/g, (character) => CMD_REPLACEMENTS[character])
      // Line breaks end a command; other control characters have no use in a hook.
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001F\u007F]+/g, ' ')
      // A backslash before the hook's closing quote would escape it for the program that runs.
      .replace(/\\+$/, '/')
  );
}

/**
 * Variables for a hook's shell. On macOS and Linux a shell does not parse the value of `"$NAME"`
 * again, so values stay as they are.
 */
export function hookEnvironment(
  variables: Readonly<Record<string, string>>,
  platform: NodeJS.Platform = process.platform,
): Record<string, string> {
  if (platform !== 'win32') return { ...variables };
  return Object.fromEntries(
    Object.entries(variables).map(([name, value]) => [
      name,
      LOCAL_PATH_VARIABLES.has(name) ? value : inertForCmd(value),
    ]),
  );
}
