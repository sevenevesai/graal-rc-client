import * as os from 'node:os';
import { describe, expect, it } from 'vitest';
import { hookEnvironment, inertForCmd } from '../../electron/services/automation/hook-environment';
import { WorkspaceProcesses } from '../../electron/services/automation/workspace-processes';

const HOSTILE = 'hi" & echo INJECTED & rem';

describe('hookEnvironment', () => {
  it('leaves values intact where the shell does not parse them again', () => {
    const variables = { GRAAL_CHAT_MESSAGE: HOSTILE };
    expect(hookEnvironment(variables, 'linux')).toEqual(variables);
    expect(hookEnvironment(variables, 'darwin')).toEqual(variables);
  });

  it('covers every variable except folders the user picked', () => {
    expect(
      hookEnvironment(
        {
          GRAAL_SERVER: 'A & B',
          GRAAL_SCRIPT_NAME: 'x|y',
          GRAAL_WORKSPACE: 'C:\\R&D (new)\\sync',
          GRAAL_BACKUP_PATH: 'C:\\R&D\\backup (1).zip',
        },
        'win32',
      ),
    ).toEqual({
      GRAAL_SERVER: 'A + B',
      GRAAL_SCRIPT_NAME: 'x/y',
      GRAAL_WORKSPACE: 'C:\\R&D (new)\\sync',
      GRAAL_BACKUP_PATH: 'C:\\R&D\\backup (1).zip',
    });
  });
});

describe('inertForCmd', () => {
  it('keeps ordinary text, including other languages, unchanged', () => {
    expect(inertForCmd("don't go, café at 10:30 #1 - ok?")).toBe(
      "don't go, café at 10:30 #1 - ok?",
    );
  });

  it('replaces everything cmd.exe gives a meaning to', () => {
    expect(inertForCmd('a"b&c|d<e>f^g%h!i(j)k')).toBe("a'b+c/d[e]f_g_h.i[j]k");
    expect(inertForCmd('one\r\ntwo\nthree\0four')).toBe('one two three four');
  });

  it('replaces look-alike quotes that ANSI programs read as a double quote', () => {
    expect(inertForCmd('\uFF02\u02BA\u201Cx\u201D')).toBe("'''x'");
  });

  it('does not let a trailing backslash escape the closing quote of the hook', () => {
    expect(inertForCmd('name\\')).toBe('name/');
    expect(inertForCmd('a\\b')).toBe('a\\b');
  });
});

describe.runIf(process.platform === 'win32')('hooks run by cmd.exe', () => {
  const processes = new WorkspaceProcesses({
    path: os.tmpdir(),
    serverName: 'My Server" & echo INJECTED',
    account: 'player1',
  });
  const run = async (command: string, message: string) => {
    const { stdout } = await processes.runShell(command, {
      timeoutMs: 10_000,
      variables: { GRAAL_CHAT_MESSAGE: message },
    });
    return stdout.trim().split(/\r?\n/);
  };

  it('prints a hostile message as one line of text, quoted or not', async () => {
    const inert = "hi' + echo INJECTED + rem";
    expect(await run('echo "%GRAAL_CHAT_MESSAGE%"', HOSTILE)).toEqual([`"${inert}"`]);
    expect(await run('echo %GRAAL_CHAT_MESSAGE%', HOSTILE)).toEqual([inert]);
  });

  it('covers the server name, which is not part of the event', async () => {
    expect(await run('echo "%GRAAL_SERVER%"', '')).toEqual([`"My Server' + echo INJECTED"`]);
  });

  it('cannot leave a parenthesised block or start a new line', async () => {
    const command = 'if 1==2 (echo %GRAAL_CHAT_MESSAGE%) else echo safe';
    expect(await run(command, 'x) else (echo INJECTED')).toEqual(['safe']);
    expect(await run('echo %GRAAL_CHAT_MESSAGE%', 'one\r\necho INJECTED')).toEqual([
      'one echo INJECTED',
    ]);
  });

  it('stays one argument for the program the hook starts', async () => {
    const printArguments = `"${process.execPath}" -e "console.log(JSON.stringify(process.argv.slice(1)))"`;
    for (const message of [HOSTILE, 'ends with a backslash\\', '\\" --output evil.bat']) {
      const [line] = await run(`${printArguments} "%GRAAL_CHAT_MESSAGE%" last`, message);
      expect(JSON.parse(line)).toEqual([inertForCmd(message), 'last']);
    }
  });
});
