/**
 * Model of `folderconfig.txt`, which decides what each file below the server's `levels` folder may
 * be used for. One rule per line, `<type> <pattern>`; `#` starts a comment line. Edits work on the
 * text itself, so comments, order and lines this module does not understand survive.
 */

export const RULE_TYPES = ['level', 'file', 'body', 'head'] as const;
export type RuleType = (typeof RULE_TYPES)[number];

export interface FolderRule {
  type: RuleType;
  /** Path below `levels`, with wildcards, such as `images/hats/*.png`. */
  pattern: string;
}

export interface FolderNode {
  name: string;
  /** Path below `levels`; `ROOT_FOLDER` for `levels` itself. */
  path: string;
  depth: number;
  hasChildren: boolean;
  types: Set<RuleType>;
}

export interface FilePattern {
  pattern: string;
  /** The last segment of `pattern`. */
  filename: string;
  types: Set<RuleType>;
}

export interface FolderTree {
  /** The root first, then every folder directly after its parent or an earlier sibling's subtree. */
  nodes: FolderNode[];
  patternsByFolder: Map<string, FilePattern[]>;
}

export const ROOT_FOLDER = '';

const RULE_LINE = /^(level|file|body|head)\s+(.+)$/i;

export function parseRule(line: string): FolderRule | null {
  const match = RULE_LINE.exec(line.trim());
  if (!match) return null;
  return { type: match[1].toLowerCase() as RuleType, pattern: match[2].trim() };
}

export function parseRules(text: string): FolderRule[] {
  return text.split('\n').flatMap((line) => parseRule(line) ?? []);
}

function splitPath(path: string): { folder: string; filename: string } {
  const slash = path.lastIndexOf('/');
  return { folder: path.slice(0, Math.max(slash, 0)), filename: path.slice(slash + 1) };
}

/** `a/b/c` → `a`, `a/b`. */
function ancestorsOf(path: string): string[] {
  const segments = path.split('/');
  return segments.slice(1).map((_, index) => segments.slice(0, index + 1).join('/'));
}

function depthOf(path: string): number {
  return path === ROOT_FOLDER ? 0 : path.split('/').length;
}

/** Compare segment by segment: plain string order puts `a-b` between `a` and `a/c`. */
function comparePaths(a: string, b: string): number {
  const [left, right] = [a.replaceAll('/', '\0'), b.replaceAll('/', '\0')];
  return left < right ? -1 : left > right ? 1 : 0;
}

export function buildFolderTree(rules: readonly FolderRule[]): FolderTree {
  const typesByFolder = new Map([[ROOT_FOLDER, new Set<RuleType>()]]);
  const patternsByFolder = new Map<string, FilePattern[]>();

  for (const { type, pattern } of rules) {
    const { folder, filename } = splitPath(pattern);
    for (const path of [...ancestorsOf(folder), folder]) {
      if (!typesByFolder.has(path)) typesByFolder.set(path, new Set());
    }
    typesByFolder.get(folder)?.add(type);

    const patterns = patternsByFolder.get(folder) ?? [];
    patternsByFolder.set(folder, patterns);
    const known = patterns.find((entry) => entry.pattern === pattern);
    if (known) known.types.add(type);
    else patterns.push({ pattern, filename, types: new Set([type]) });
  }

  const paths = [...typesByFolder.keys()];
  const parents = new Set(paths.filter((path) => path !== ROOT_FOLDER).map(parentOf));
  const nodes = paths.sort(comparePaths).map((path) => ({
    name: path === ROOT_FOLDER ? 'levels/' : splitPath(path).filename,
    path,
    depth: depthOf(path),
    hasChildren: parents.has(path),
    types: typesByFolder.get(path) ?? new Set<RuleType>(),
  }));

  return { nodes, patternsByFolder };
}

function parentOf(path: string): string {
  return splitPath(path).folder;
}

export function searchFolders(nodes: readonly FolderNode[], term: string): FolderNode[] {
  const needle = term.toLowerCase();
  return nodes.filter(({ path, name }) => (path || name).toLowerCase().includes(needle));
}

/** Folders whose ancestors are all expanded. The root cannot be collapsed. */
export function visibleFolders(
  nodes: readonly FolderNode[],
  isExpanded: (path: string) => boolean,
): FolderNode[] {
  return nodes.filter(({ path }) => ancestorsOf(path).every(isExpanded));
}

/**
 * The rule types to write when `types` are added for `pattern`. A `level` rule for level files gets
 * a `file` rule as well.
 */
export function withFileType(types: readonly RuleType[], pattern: string): RuleType[] {
  const isLevelFile = /\*\.(nw|gmap)|\.(nw|gmap)$/.test(pattern);
  const needsFile = types.includes('level') && !types.includes('file') && isLevelFile;
  return needsFile ? [...types, 'file'] : [...types];
}

function formatRules(types: readonly RuleType[], pattern: string): string[] {
  return types.map((type) => `${type}   ${pattern}`);
}

export function appendRules(text: string, types: readonly RuleType[], pattern: string): string {
  return [text, ...formatRules(types, pattern)].join('\n');
}

/** Add rules after the last one for the same folder or a parent of it, or at the end. */
export function insertRules(text: string, types: readonly RuleType[], pattern: string): string {
  const lines = text.split('\n');
  const { folder } = splitPath(pattern);
  const neighbours = new Set([folder, ...ancestorsOf(folder)]);
  const lastNeighbour = lines.findLastIndex((line) => {
    const rule = parseRule(line);
    return rule !== null && neighbours.has(splitPath(rule.pattern).folder);
  });
  lines.splice(
    lastNeighbour === -1 ? lines.length : lastNeighbour + 1,
    0,
    ...formatRules(types, pattern),
  );
  return lines.join('\n');
}

/** Remove a pattern's rules, or only its rule of one type. */
export function removeRules(text: string, pattern: string, type?: RuleType): string {
  return text
    .split('\n')
    .filter((line) => {
      const rule = parseRule(line);
      return rule?.pattern !== pattern || (type !== undefined && rule.type !== type);
    })
    .join('\n');
}
