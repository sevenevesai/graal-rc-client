/** Commands the app answers itself. Everything else, known or not, goes to the server. */
export type LocalCommand =
  | {
      readonly type: 'open-player';
      readonly account: string;
      readonly tab: 'attributes' | 'rights';
    }
  | { readonly type: 'open-comments'; readonly name: string }
  | { readonly type: 'clear'; readonly allChannels: boolean };

export function parseLocalCommand(input: string): LocalCommand | null {
  const [command, ...words] = input.trim().split(/\s+/);
  const argument = words.join(' ');

  switch (command.toLowerCase()) {
    case '/open':
      return argument ? { type: 'open-player', account: argument, tab: 'attributes' } : null;
    case '/openrights':
      return argument ? { type: 'open-player', account: argument, tab: 'rights' } : null;
    case '/opencomments':
      return argument ? { type: 'open-comments', name: argument } : null;
    case '/clear':
      return { type: 'clear', allChannels: argument.toLowerCase() === 'all' };
    default:
      return null;
  }
}
