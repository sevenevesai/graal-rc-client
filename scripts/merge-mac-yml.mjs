#!/usr/bin/env node
/**
 * Merge the latest-mac.yml of each macOS architecture into one update manifest.
 *
 * The architectures are built on separate runners (.github/workflows/release.yml), and each writes a
 * manifest that lists only its own files. The updater reads a single manifest and picks its entry
 * from the `files` list, so publishing one of the originals leaves the other architecture without
 * updates.
 *
 * Usage: node scripts/merge-mac-yml.mjs <manifest-a> <manifest-b> <output>
 */
import fs from 'node:fs';
import yaml from 'js-yaml';

const [, , inA, inB, out] = process.argv;
if (!inA || !inB || !out) {
  console.error('Usage: merge-mac-yml.mjs <yml-a> <yml-b> <output>');
  process.exit(1);
}

const a = yaml.load(fs.readFileSync(inA, 'utf8'));
const b = yaml.load(fs.readFileSync(inB, 'utf8'));

if (a.version !== b.version) {
  console.error(`Version mismatch: ${inA}=${a.version} vs ${inB}=${b.version}`);
  process.exit(1);
}

const byUrl = new Map();
for (const f of [...(a.files ?? []), ...(b.files ?? [])]) {
  byUrl.set(f.url, f);
}
const files = [...byUrl.values()];

// Updaters that do not read `files` use the top-level path and hash. Prefer Apple silicon.
const canonical =
  files.find((f) => /arm64\.zip$/i.test(f.url)) ??
  files.find((f) => /\.zip$/i.test(f.url)) ??
  files[0];

if (!canonical) {
  console.error('No files in either input yml');
  process.exit(1);
}

const merged = {
  version: a.version,
  files,
  path: canonical.url,
  sha512: canonical.sha512,
  releaseDate:
    [a.releaseDate, b.releaseDate].filter(Boolean).sort().pop() ?? a.releaseDate ?? b.releaseDate,
};

fs.writeFileSync(out, yaml.dump(merged, { lineWidth: 1000, quotingType: "'" }));
console.log(
  `Merged ${a.files?.length ?? 0} + ${b.files?.length ?? 0} -> ${files.length} entries in ${out}`,
);
