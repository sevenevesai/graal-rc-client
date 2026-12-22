/**
 * Folder rules decide what an account may read and write, one per line:
 *
 *   r levels/*.nw
 *   rw npcs/*.txt
 *   -r images/*.gif
 *
 * The flags are `r`, `w` or `rw`, and a leading `-` revokes them. A path that matches no rule has
 * no rights. When several rules match, the most specific one decides. `*` does not cross `/`, so
 * lists repeat `levels/*` with one more `/*` for every level of subfolders.
 *
 * Two server packets use this syntax with different content:
 * - Packet 62 (rights of an account) holds the rules as staff wrote them, including grants for the
 *   virtual folders `WEAPONS/`, `CLASSES/` and `NPCS/`.
 * - Packet 65 (folder list) is the server's expansion of those rules into folders that exist on
 *   disk. The virtual folders never appear in it, so it cannot answer whether a script is readable.
 *
 * The NPC-Server checks a script request against `WEAPONS/<name>`, `CLASSES/<name>` or
 * `NPCS/<name>`. It answers a refused one with "No read rights for WEAPONS/<name>" in RC chat,
 * which every staff member sees. Bulk operations check the rules first to avoid that.
 */
export interface FolderRightRule {
  pattern: string;
  read: boolean;
  write: boolean;
  deny: boolean;
  /** Characters of the pattern that are not wildcards. */
  specificity: number;
}

export type RightsScriptType = 'weapons' | 'classes' | 'npcs';

/** Splits the quoted list that both rights packets use: `"rw levels/*","r docs/*"`. */
export function splitRightsList(text: string): string[] {
  return text
    .split('","')
    .map((entry) => entry.replace(/^"|"$/g, '').trim())
    .filter((entry) => entry.length > 0);
}

/** Lines that are not rules are ignored. */
export function parseFolderRightRules(entries: readonly string[]): FolderRightRule[] {
  return entries.flatMap((entry) => parseRule(entry.trim()) ?? []);
}

function parseRule(entry: string): FolderRightRule | null {
  const space = entry.indexOf(' ');
  if (space <= 0) return null;
  const flags = entry.slice(0, space).toLowerCase();
  const pattern = normalizePath(entry.slice(space + 1));
  if (!pattern || !/^-?[rw]+$/.test(flags)) return null;
  return {
    pattern,
    read: flags.includes('r'),
    write: flags.includes('w'),
    deny: flags.startsWith('-'),
    specificity: pattern.replace(/[*?]/g, '').length,
  };
}

function normalizePath(path: string): string {
  return path.trim().replace(/\\/g, '/').replace(/^\/+/, '');
}

/** Takes a normalized path in lower case. */
type RuleMatcher = (path: string) => boolean;

/**
 * Where the server's behaviour is not known for certain, this leans toward "readable": it ignores
 * case, and a folder without a wildcard covers everything in it. A wrong "readable" costs one chat
 * line, after which the denial is remembered. A wrong "unreadable" silently leaves a script out of
 * every sync and backup.
 */
function compilePattern(pattern: string): RuleMatcher {
  const text = normalizePath(pattern).toLowerCase();
  if (!/[*?]/.test(text)) {
    const folder = text.endsWith('/') ? text : `${text}/`;
    return (path) => path === text || path.startsWith(folder);
  }
  const source = text
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]');
  const expression = new RegExp(`^${source}$`);
  return (path) => expression.test(path);
}

/**
 * Rule lists run to thousands of entries, and a sync checks thousands of scripts against them. A
 * full scan per check blocks the main thread for a minute or more. Wildcards do not cross `/`, so
 * a rule whose first path segment has none can only match paths that start with that segment.
 * Rules are looked up by it, and patterns are compiled on first use.
 */
class RuleIndex {
  private readonly bySegment = new Map<string, number[]>();
  /** Rules with a wildcard in the first segment, which can match any path. */
  private readonly anySegment: number[] = [];
  private readonly candidates = new Map<string, readonly number[]>();
  private readonly matchers = new Map<number, RuleMatcher>();

  constructor(private readonly rules: readonly FolderRightRule[]) {
    rules.forEach((rule, position) => {
      if (!rule.read) return;
      const segment = firstSegment(normalizePath(rule.pattern).toLowerCase());
      if (/[*?]/.test(segment)) {
        this.anySegment.push(position);
        return;
      }
      const sameSegment = this.bySegment.get(segment);
      if (sameSegment) sameSegment.push(position);
      else this.bySegment.set(segment, [position]);
    });
  }

  canRead(path: string): boolean {
    let decisive: FolderRightRule | undefined;
    for (const position of this.candidatesFor(firstSegment(path))) {
      if (!this.matcher(position)(path)) continue;
      const rule = this.rules[position];
      // Among equally specific rules the last one counts.
      if (!decisive || rule.specificity >= decisive.specificity) decisive = rule;
    }
    return decisive !== undefined && !decisive.deny;
  }

  /** In list order, which decides between equally specific rules. */
  private candidatesFor(segment: string): readonly number[] {
    let candidates = this.candidates.get(segment);
    if (!candidates) {
      const sameSegment = this.bySegment.get(segment) ?? [];
      candidates = [...sameSegment, ...this.anySegment].sort((a, b) => a - b);
      this.candidates.set(segment, candidates);
    }
    return candidates;
  }

  private matcher(position: number): RuleMatcher {
    let matcher = this.matchers.get(position);
    if (!matcher) {
      matcher = compilePattern(this.rules[position].pattern);
      this.matchers.set(position, matcher);
    }
    return matcher;
  }
}

function firstSegment(path: string): string {
  const slash = path.indexOf('/');
  return slash < 0 ? path : path.slice(0, slash);
}

/** Rule lists are not changed after parsing, so the list itself can be the key. */
const indexes = new WeakMap<readonly FolderRightRule[], RuleIndex>();

export function canRead(rules: readonly FolderRightRule[], path: string): boolean {
  let index = indexes.get(rules);
  if (!index) {
    index = new RuleIndex(rules);
    indexes.set(rules, index);
  }
  return index.canRead(normalizePath(path).toLowerCase());
}

/**
 * Script names can contain `/`. The `.txt` form is checked too, because some lists grant scripts as
 * `rw npcs/*.txt`. An empty list means no rights: callers that do not know the rules must not ask.
 */
export function isScriptReadable(
  rules: readonly FolderRightRule[],
  type: RightsScriptType,
  name: string,
): boolean {
  return canRead(rules, `${type}/${name}`) || canRead(rules, `${type}/${name}.txt`);
}
