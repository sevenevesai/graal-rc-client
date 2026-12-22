export type ScanLine = 'section' | 'script' | 'match' | null;

const SECTION = /^Scanning for .+ in (?:weapons|classes|npcs|levels|all)/i;

/**
 * The heading above a script's matches, e.g. `-HUD/Clock:` (weapon), `Config:` (weapon or database
 * NPC), `Class door:` or `Guard (in level town.nw at pos (30, 30)):` (level NPC).
 */
const SCRIPT_HEADINGS = [
  /^-[\w/-]+:$/,
  /^(?:Class )?[A-Za-z][\w/-]*:$/,
  /^[A-Za-z][\w/-]* \(in level [^()]+ at pos \(-?\d+(?:\.\d+)?, ?-?\d+(?:\.\d+)?\)\):$/,
];

/** A matching line is `>12: code`; the lines around it lack the `>` and stay unmarked. */
const MATCH = /^>\d+:/;

/** Recognise a line of `/scriptscan` output. Needs the whole line, before it is split into links. */
export function classifyScanLine(line: string): ScanLine {
  const text = line.trim();
  if (SECTION.test(text)) return 'section';
  if (SCRIPT_HEADINGS.some((heading) => heading.test(text))) return 'script';
  return MATCH.test(text) ? 'match' : null;
}
