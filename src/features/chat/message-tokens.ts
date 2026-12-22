/** A piece of a chat line. Lines are split once, on arrival, so rows render without parsing. */
export type MessageToken =
  | { readonly type: 'text'; readonly content: string }
  | {
      readonly type: 'pm-link';
      readonly account: string;
      readonly nickname: string;
      readonly playerId: number;
    }
  | { readonly type: 'file-link'; readonly path: string; readonly extension: string }
  | { readonly type: 'url-link'; readonly url: string };

/**
 * In order: `[PM_LINK|account|nickname|id]`, which the main process adds for a received PM (pipes,
 * because account names can contain colons), then web addresses, then paths of known file types.
 */
const LINK = new RegExp(
  [
    String.raw`\[PM_LINK\|(?<account>[^|]+)\|(?<nickname>[^|]*)\|(?<playerId>\d+)\]`,
    String.raw`(?<url>https?:\/\/[^\s<>"')\]]+)`,
    String.raw`\b(?<path>[\w.-]+(?:\/[\w.-]+)*\.(?<extension>nw|graal|zelda|gmap|txt|gs2|gs1|png|gif|jpg|jpeg|bmp|mng|gani|wav|mp3|ogg|mid|midi))\b`,
  ].join('|'),
  'gi',
);

/** Punctuation that ends the sentence rather than the address. */
const TRAILING_PUNCTUATION = /[.,;:!?)}\]]+$/;

export function tokenizeMessage(message: string): MessageToken[] {
  const tokens: MessageToken[] = [];
  let end = 0;

  for (const match of message.matchAll(LINK)) {
    const { token, length } = toLink(match);
    if (match.index > end) {
      tokens.push({ type: 'text', content: message.slice(end, match.index) });
    }
    tokens.push(token);
    end = match.index + length;
  }

  if (end < message.length || tokens.length === 0) {
    tokens.push({ type: 'text', content: message.slice(end) });
  }
  return tokens;
}

function toLink(match: RegExpMatchArray): { token: MessageToken; length: number } {
  const { account, nickname, playerId, url, path, extension } = match.groups ?? {};
  if (url !== undefined) {
    const trimmed = url.replace(TRAILING_PUNCTUATION, '');
    return { token: { type: 'url-link', url: trimmed }, length: trimmed.length };
  }
  if (path !== undefined) {
    return { token: { type: 'file-link', path, extension }, length: path.length };
  }
  return {
    token: { type: 'pm-link', account, nickname, playerId: Number(playerId) },
    length: match[0].length,
  };
}
