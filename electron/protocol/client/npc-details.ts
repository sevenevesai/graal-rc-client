/** What a server backup stores about an NPC besides its script and flags. */
export interface NpcDetails {
  level?: string;
  scripter?: string;
  image?: string;
  startLevel?: string;
  startX?: string;
  startY?: string;
  x?: string;
  y?: string;
  ani?: string;
  head?: string;
  body?: string;
  sword?: string;
  shield?: string;
  joinedClasses?: string[];
}

const TEXT_FIELDS: Readonly<Record<string, Exclude<keyof NpcDetails, 'joinedClasses'>>> = {
  LEVEL: 'level',
  SCRIPTER: 'scripter',
  IMAGE: 'image',
  STARTLEVEL: 'startLevel',
  STARTX: 'startX',
  STARTY: 'startY',
  X: 'x',
  Y: 'y',
  ANI: 'ani',
  HEAD: 'head',
  BODY: 'body',
  SWORD: 'sword',
  SHIELD: 'shield',
};

/** Reads comma-separated `KEY=value` or `KEY value` entries. Unknown keys are ignored. */
export function parseNpcDetails(text: string): NpcDetails {
  const details: NpcDetails = {};
  for (const entry of splitEntries(text)) {
    const equals = entry.indexOf('=');
    const separator = equals > 0 ? equals : entry.indexOf(' ');
    if (separator <= 0) continue;
    const key = entry.slice(0, separator).toUpperCase();
    const value = entry.slice(separator + 1);
    if (key === 'JOINEDCLASSES') details.joinedClasses = value.split(',').filter(Boolean);
    else if (Object.hasOwn(TEXT_FIELDS, key)) details[TEXT_FIELDS[key]] = value;
  }
  return details;
}

/** Splits at commas outside double quotes, removes the quotes and drops empty entries. */
function splitEntries(text: string): string[] {
  const entries: string[] = [];
  let current = '';
  let insideQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"' && insideQuotes && text[i + 1] === '"') {
      current += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === ',' && !insideQuotes) {
      if (current) entries.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  if (current) entries.push(current);
  return entries;
}
