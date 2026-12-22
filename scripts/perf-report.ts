/**
 * Summarize a performance capture (from the app or scripts/perf-replay.ts) as markdown,
 * optionally against a baseline capture.
 *
 *   npx tsx scripts/perf-report.ts <capture.jsonl | --latest> [--baseline FILE] [--top N] [--out FILE]
 *   npx tsx scripts/perf-report.ts --list
 *
 * --latest / --list look in the app's userData perf folders (dev and packaged names).
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { parseCapture, summarize } from '../electron/perf/capture';
import { formatReport } from '../electron/perf/capture-report';
import { formatStallAttribution, type CpuProfile } from '../electron/perf/cpu-profile';

/** userData folder names: package.json "name" in dev, electron-builder productName when packaged. */
const APP_DIR_NAMES = ['graal-rc-app', 'Graal RC'];

function perfFolders(): string[] {
  const home = os.homedir();
  const base =
    process.platform === 'win32'
      ? (process.env.APPDATA ?? path.join(home, 'AppData', 'Roaming'))
      : process.platform === 'darwin'
        ? path.join(home, 'Library', 'Application Support')
        : (process.env.XDG_CONFIG_HOME ?? path.join(home, '.config'));
  return APP_DIR_NAMES.map((n) => path.join(base, n, 'perf')).filter((d) => fs.existsSync(d));
}

function listCaptures(): Array<{ file: string; mtime: number; size: number }> {
  const out: Array<{ file: string; mtime: number; size: number }> = [];
  for (const dir of perfFolders()) {
    for (const name of fs.readdirSync(dir)) {
      if (!name.endsWith('.jsonl')) continue;
      const file = path.join(dir, name);
      const st = fs.statSync(file);
      out.push({ file, mtime: st.mtimeMs, size: st.size });
    }
  }
  return out.sort((a, b) => b.mtime - a.mtime);
}

function main(): void {
  const argv = process.argv.slice(2);
  let input: string | null = null;
  let baseline: string | null = null;
  let top = 15;
  let out: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--list') {
      const caps = listCaptures();
      if (!caps.length)
        console.log(`No captures found in: ${perfFolders().join(', ') || '(no perf folder yet)'}`);
      for (const c of caps)
        console.log(
          `${new Date(c.mtime).toISOString()}  ${(c.size / 1024).toFixed(0).padStart(7)} KB  ${c.file}`,
        );
      return;
    }
    if (a === '--latest') {
      const newest = listCaptures()[0];
      if (!newest)
        throw new Error(
          `no captures found in ${perfFolders().join(', ') || 'the app perf folder'}`,
        );
      input = newest.file;
    } else if (a === '--baseline') baseline = argv[++i] ?? null;
    else if (a === '--top') top = Math.max(1, Number.parseInt(argv[++i] ?? '', 10) || top);
    else if (a === '--out') out = argv[++i] ?? null;
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else input = a;
  }
  if (!input)
    throw new Error(
      'usage: npx tsx scripts/perf-report.ts <capture.jsonl | --latest | --list> [--baseline FILE] [--top N] [--out FILE]',
    );

  const capture = parseCapture(fs.readFileSync(input, 'utf8'));
  const cur = summarize(capture);
  const base = baseline ? summarize(parseCapture(fs.readFileSync(baseline, 'utf8'))) : null;
  let report =
    `<!-- ${input}${baseline ? ` vs ${baseline}` : ''} -->\n` + formatReport(cur, base, { top });
  const profilePath = input.replace(/\.jsonl$/, '.cpuprofile');
  if (profilePath !== input && fs.existsSync(profilePath)) {
    const profile = JSON.parse(fs.readFileSync(profilePath, 'utf8')) as CpuProfile;
    report += '\n' + formatStallAttribution(capture, profile, top).join('\n');
  }
  if (out) {
    fs.writeFileSync(out, report + '\n');
    console.log(`Report written to ${out}`);
  } else {
    console.log(report);
  }
}

try {
  main();
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
