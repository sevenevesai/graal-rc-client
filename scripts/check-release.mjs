#!/usr/bin/env node
/**
 * Refuse to build a release whose installers would check the wrong place for updates.
 *
 * Usage: node scripts/check-release.mjs <tag> <owner/repository>
 */
import { readFileSync } from 'node:fs';

const [tag, repository] = process.argv.slice(2);
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const configured = manifest.repository.url.replace(/^https:\/\/github\.com\/|\.git$/g, '');

const problems = [];
if (tag !== `v${manifest.version}`) {
  problems.push(`Tag ${tag} does not match version ${manifest.version} in package.json.`);
}
if (configured.toLowerCase() !== repository?.toLowerCase()) {
  problems.push(
    `package.json names ${configured}, but this is ${repository}. Update "repository", "homepage" and "bugs".`,
  );
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Releasing ${repository} ${tag}`);
