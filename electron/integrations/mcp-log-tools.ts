/**
 * Server log tools behind the MCP API: list, read and search the log files on the RC server.
 *
 * Output is sized for an AI client's tool-result limit (about 25K tokens, roughly 100 KB of
 * ASCII), so every operation has a default byte budget below a hard ceiling and reports a hint
 * when it had to cut.
 */

import type { FileEntry, RCClient } from '../protocol/client/rc-client';
import { downloadRemoteFile, listRemoteDirectory } from '../session/remote-directory';
import { HttpError, compilePattern } from './http-util';

const OUTPUT_DEFAULT_BYTES = 80 * 1024;
const OUTPUT_CEILING_BYTES = 100 * 1024;
const MIN_READ_BYTES = 1024;
const MIN_SEARCH_BYTES = 4096;
const SECONDS_PER_HOUR = 3600;
const DEFAULT_LOG_FOLDER = 'logs/';

const kb = (bytes: number) => Math.round(bytes / 1024);

function number(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

interface LogFileInfo {
  name: string;
  path: string;
  sizeBytes: number;
  sizeKB: number;
  /** Unix seconds. */
  modTime: number;
  modTimeIso: string;
  ageHours: number;
}

interface LogSearchMatch {
  line: number;
  text: string;
  /** Preceding, matching and following lines, formatted `N: text`. */
  context: string[];
}

interface LogSearchFileResult {
  file: string;
  sizeBytes: number;
  totalLines: number;
  matchCount: number;
  truncated: boolean;
  matches: LogSearchMatch[];
}

export function normalizeFolder(folder: string): string {
  if (!folder) return '';
  const trimmed = folder.replace(/\\/g, '/').replace(/^\/+/, '');
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
}

export function searchLinesWithContext(
  lines: string[],
  regex: RegExp,
  contextLines: number,
  maxMatches: number,
  byteBudget: number,
): { matches: LogSearchMatch[]; truncated: boolean; matchCount: number; bytesUsed: number } {
  const matches: LogSearchMatch[] = [];
  let matchCount = 0;
  let bytesUsed = 0;
  let budgetHit = false;
  for (let i = 0; i < lines.length; i++) {
    if (!regex.test(lines[i])) continue;
    matchCount++;
    if (matches.length >= maxMatches || budgetHit) continue;

    const start = Math.max(0, i - contextLines);
    const end = Math.min(lines.length - 1, i + contextLines);
    const context: string[] = [];
    let matchBytes = lines[i].length + 8;
    for (let j = start; j <= end; j++) {
      const line = `${j === i ? '>' : ' '} ${j + 1}: ${lines[j]}`;
      context.push(line);
      matchBytes += line.length;
    }
    if (bytesUsed + matchBytes > byteBudget) {
      budgetHit = true;
      continue;
    }
    bytesUsed += matchBytes;
    matches.push({ line: i + 1, text: lines[i], context });
  }
  return { matches, truncated: matchCount > matches.length, matchCount, bytesUsed };
}

async function listLogFiles(
  rc: RCClient,
  folder: string,
  sinceHours: number | null,
): Promise<{ folder: string; files: LogFileInfo[] }> {
  const normalized = normalizeFolder(folder || DEFAULT_LOG_FOLDER);
  const listing = await listRemoteDirectory(rc, normalized);
  const nowSec = Math.floor(Date.now() / 1000);
  const cutoffSec = sinceHours === null ? null : nowSec - sinceHours * SECONDS_PER_HOUR;

  const files = listing.entries
    .filter((entry: FileEntry) => !entry.isDirectory)
    .filter((entry: FileEntry) => cutoffSec === null || entry.modTime >= cutoffSec)
    .map((entry: FileEntry) => ({
      name: entry.name,
      path: `${normalized}${entry.name}`,
      sizeBytes: entry.size,
      sizeKB: kb(entry.size),
      modTime: entry.modTime,
      modTimeIso: entry.modTime ? new Date(entry.modTime * 1000).toISOString() : '',
      ageHours: entry.modTime ? +((nowSec - entry.modTime) / SECONDS_PER_HOUR).toFixed(2) : -1,
    }))
    .sort((a, b) => b.modTime - a.modTime);
  return { folder: normalized, files };
}

async function fetchLogContent(rc: RCClient, path: string): Promise<string> {
  return (await downloadRemoteFile(rc, path)).toString('latin1');
}

export async function listLogs(rc: RCClient, body: Record<string, unknown>) {
  const folder = typeof body.folder === 'string' ? body.folder : DEFAULT_LOG_FOLDER;
  const sinceHours = number(body.since_hours, 72);
  const result = await listLogFiles(rc, folder, sinceHours);
  return {
    folder: result.folder,
    sinceHours,
    fileCount: result.files.length,
    totalSizeKB: result.files.reduce((sum, file) => sum + file.sizeKB, 0),
    files: result.files,
  };
}

export async function readLog(rc: RCClient, body: Record<string, unknown>) {
  const { path, match_pattern: matchPattern } = body;
  if (!path || typeof path !== 'string') throw new HttpError(400, 'path required');
  const tailLines = number(body.tail_lines, 0);
  const headLines = number(body.head_lines, 0);
  const filter =
    typeof matchPattern === 'string' && matchPattern ? compilePattern(matchPattern) : null;
  const maxBytes = Math.min(
    Math.max(MIN_READ_BYTES, number(body.max_bytes, OUTPUT_DEFAULT_BYTES)),
    OUTPUT_CEILING_BYTES,
  );

  const content = await fetchLogContent(rc, path);
  const rawBytes = Buffer.byteLength(content, 'latin1');
  if (rawBytes > maxBytes && !(tailLines || headLines || filter)) {
    throw new HttpError(
      413,
      `File is ${kb(rawBytes)}KB, exceeds max_bytes ${kb(maxBytes)}KB. Add a filter: match_pattern="<regex>", or tail_lines=500, or head_lines=500. Ceiling is ${kb(OUTPUT_CEILING_BYTES)}KB; raise max_bytes if needed but narrow the filter first.`,
    );
  }

  const allLines = content.split(/\r?\n/);
  let lines = filter ? allLines.filter((line) => filter.test(line)) : allLines;
  const matchedLines = lines.length;
  if (tailLines > 0) lines = lines.slice(-tailLines);
  else if (headLines > 0) lines = lines.slice(0, headLines);

  let out = lines.join('\n');
  const filteredBytes = Buffer.byteLength(out, 'latin1');
  let hint: string | undefined;
  if (filteredBytes > maxBytes) {
    const slice = out.slice(0, maxBytes);
    const lastNewline = slice.lastIndexOf('\n');
    out = lastNewline > 0 ? slice.slice(0, lastNewline) : slice;
    hint = `returned ${kb(Buffer.byteLength(out, 'latin1'))}KB of ${kb(filteredBytes)}KB after filter. Narrow match_pattern, lower tail_lines/head_lines, or raise max_bytes (current ${kb(maxBytes)}KB, ceiling ${kb(OUTPUT_CEILING_BYTES)}KB).`;
  }

  return {
    path,
    totalLines: allLines.length,
    matchedLines,
    returnedLines: out ? out.split('\n').length : 0,
    sizeBytes: rawBytes,
    returnedBytes: Buffer.byteLength(out, 'latin1'),
    truncated: hint !== undefined,
    hint,
    content: out,
  };
}

export async function searchLogs(rc: RCClient, body: Record<string, unknown>) {
  const { pattern } = body;
  if (!pattern || typeof pattern !== 'string') throw new HttpError(400, 'pattern required');
  const regex = compilePattern(pattern);
  const folder = typeof body.folder === 'string' ? body.folder : DEFAULT_LOG_FOLDER;
  const sinceHours = number(body.since_hours, 24);
  const maxFiles = number(body.max_files, 5);
  const maxMatchesPerFile = number(body.max_matches_per_file, 50);
  const contextLines = number(body.context_lines, 2);
  const budgetBytes = Math.min(
    Math.max(MIN_SEARCH_BYTES, number(body.max_total_bytes, OUTPUT_DEFAULT_BYTES)),
    OUTPUT_CEILING_BYTES,
  );

  const { folder: normalized, files } = await listLogFiles(rc, folder, sinceHours);
  const targetFiles = files.slice(0, maxFiles);
  const results: LogSearchFileResult[] = [];
  let totalBytesScanned = 0;
  let totalMatches = 0;
  let usedBytes = 0;
  let budgetExhausted = false;
  let filesStopped = 0;

  for (const file of targetFiles) {
    if (budgetExhausted) {
      filesStopped++;
      continue;
    }
    try {
      const lines = (await fetchLogContent(rc, file.path)).split(/\r?\n/);
      totalBytesScanned += file.sizeBytes;
      const found = searchLinesWithContext(
        lines,
        regex,
        contextLines,
        maxMatchesPerFile,
        budgetBytes - usedBytes,
      );
      totalMatches += found.matchCount;
      usedBytes += found.bytesUsed;
      results.push({
        file: file.path,
        sizeBytes: file.sizeBytes,
        totalLines: lines.length,
        matchCount: found.matchCount,
        truncated: found.truncated,
        matches: found.matches,
      });
      if (usedBytes >= budgetBytes) budgetExhausted = true;
    } catch (error) {
      results.push({
        file: file.path,
        sizeBytes: file.sizeBytes,
        totalLines: 0,
        matchCount: 0,
        truncated: false,
        matches: [{ line: 0, text: `<error reading file: ${error}>`, context: [] }],
      });
    }
  }

  let hint: string | undefined;
  if (budgetExhausted) {
    hint = `Output budget exhausted at ${kb(usedBytes)}KB/${kb(budgetBytes)}KB after ${totalMatches} match(es). Tighten pattern, lower context_lines, or lower max_matches_per_file. ${filesStopped} file(s) not scanned.`;
  } else if (results.some((result) => result.truncated)) {
    hint = 'Some files hit max_matches_per_file. Raise it, or tighten pattern for precision.';
  }

  return {
    folder: normalized,
    pattern,
    sinceHours,
    filesInWindow: files.length,
    filesScanned: targetFiles.length - filesStopped,
    filesSkipped: Math.max(0, files.length - targetFiles.length) + filesStopped,
    totalBytesScanned,
    totalMatches,
    outputBytes: usedBytes,
    budgetBytes,
    budgetExhausted,
    hint,
    results,
  };
}
