export type IrcEvent =
  | { readonly type: 'join'; readonly channel: string }
  | {
      readonly type: 'message';
      readonly channel: string;
      readonly source: string;
      readonly message: string;
    };

/** Reads `GraalEngine,irc,<command>,...`. Null for anything else the server sends as text. */
export function parseIrcEvent(text: string): IrcEvent | null {
  const [, service, command, ...params] = splitQuotedFields(text);
  if (service !== 'irc') return null;
  if (command === 'join' && params.length >= 1) {
    return { type: 'join', channel: params[0].trim() };
  }
  if (command === 'privmsg' && params.length >= 3) {
    const [source, channel, message] = params;
    return { type: 'message', channel, source, message };
  }
  return null;
}

/**
 * The request behind the GS2 call `sendtoirc("privmsg", "source,channel,message")`.
 *
 * Without the source the server takes the channel for the message and drops it without an error.
 * The server fills in the real sender itself, so the source is only a required placeholder.
 */
export function formatIrcMessage(source: string, channel: string, message: string): string {
  return ['GraalEngine', 'irc', 'privmsg', ...[source, channel, message].map(quoteField)].join(',');
}

/** Quotes a CommaText field when it contains a comma, a quote or white space. */
function quoteField(field: string): string {
  return /[",\s]/.test(field) ? `"${field.replace(/"/g, '""')}"` : field;
}

function splitQuotedFields(text: string): string[] {
  const fields: string[] = [];
  let current = '';
  let insideQuotes = false;
  for (const char of text) {
    if (char === '"') insideQuotes = !insideQuotes;
    else if (char === ',' && !insideQuotes) {
      fields.push(current.trim());
      current = '';
    } else current += char;
  }
  if (current) fields.push(current.trim());
  return fields;
}
