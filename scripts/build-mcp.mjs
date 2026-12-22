/**
 * Prepares the MCP server for packaging into `build/mcp-server/`, which electron-builder ships
 * as the app's `mcp-server` resource folder.
 *   Windows:      a standalone executable built with pkg, so users need no Node.js.
 *   macOS, Linux: `index.js`, `package.json` and production `node_modules`; needs Node.js.
 */
import { execSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const serverDir = path.join(root, 'mcp-server');
const outDir = path.join(root, 'build', 'mcp-server');

const run = (command) => execSync(command, { cwd: serverDir, stdio: 'inherit' });

// A fresh clone has no build/ output yet.
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

if (process.platform === 'win32') {
  // pkg is a dev dependency, so install everything.
  run('npm ci');
  const exePath = path.join(outDir, 'graal-rc-mcp.exe');
  run(`npx pkg . --targets node20-win-x64 --output "${exePath}"`);
  if (!fs.existsSync(exePath)) {
    console.error('Build failed: executable not found');
    process.exit(1);
  }
  const megabytes = (fs.statSync(exePath).size / 1024 / 1024).toFixed(1);
  console.log(`MCP server built: ${exePath} (${megabytes} MB)`);
} else {
  run('npm ci --omit=dev');
  for (const file of ['index.js', 'package.json']) {
    fs.copyFileSync(path.join(serverDir, file), path.join(outDir, file));
  }
  // Dereference links: node_modules can hold symlinks that would dangle outside this tree.
  fs.cpSync(path.join(serverDir, 'node_modules'), path.join(outDir, 'node_modules'), {
    recursive: true,
    dereference: true,
  });
  console.log(`MCP server bundled: ${outDir}`);
}
