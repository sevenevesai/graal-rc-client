/**
 * Generates the app icons in `build/` from the one source image, `build/icon-1024.png`.
 *
 * Writes `icon-{16,24,32,48,64,128,256,512}.png`, `icon.png` (256 px), `icon.ico`, and
 * `icons/<size>x<size>.png` for Linux. On macOS it also builds `icon.icns` with `iconutil`;
 * elsewhere electron-builder converts `icon-1024.png` itself.
 */
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const buildDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'build');
const sourceIcon = path.join(buildDir, 'icon-1024.png');

const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];
const LINUX_SIZES = [16, 32, 48, 64, 128, 256, 512];
/** macOS iconset base sizes; each also gets an @2x file. */
const ICNS_BASE_SIZES = [16, 32, 64, 128, 256, 512];

async function resizeTo(size, outputPath) {
  await sharp(sourceIcon)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(outputPath);
}

/** An .ico file holding the given PNG images. */
function createIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(pngs.length, 4);

  const directory = Buffer.alloc(pngs.length * 16);
  let offset = header.length + directory.length;
  pngs.forEach((png, i) => {
    const entry = i * 16;
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    directory.writeUInt8(width >= 256 ? 0 : width, entry); // 0 means 256
    directory.writeUInt8(height >= 256 ? 0 : height, entry + 1);
    directory.writeUInt16LE(1, entry + 4); // colour planes
    directory.writeUInt16LE(32, entry + 6); // bits per pixel
    directory.writeUInt32LE(png.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, directory, ...pngs]);
}

async function createIcns() {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'graal-rc-icons-'));
  // iconutil accepts only folders with this extension.
  const iconset = path.join(workDir, 'icon.iconset');
  fs.mkdirSync(iconset);
  try {
    for (const size of ICNS_BASE_SIZES) {
      await resizeTo(size, path.join(iconset, `icon_${size}x${size}.png`));
      await resizeTo(size * 2, path.join(iconset, `icon_${size}x${size}@2x.png`));
    }
    execFileSync('iconutil', ['-c', 'icns', '-o', path.join(buildDir, 'icon.icns'), iconset]);
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

if (!fs.existsSync(sourceIcon)) {
  console.error(`Source icon not found: ${sourceIcon}`);
  process.exit(1);
}

const icoPngs = [];
for (const size of ICO_SIZES) {
  const file = path.join(buildDir, `icon-${size}.png`);
  await resizeTo(size, file);
  icoPngs.push(fs.readFileSync(file));
}
await resizeTo(512, path.join(buildDir, 'icon-512.png'));
await resizeTo(256, path.join(buildDir, 'icon.png'));
fs.writeFileSync(path.join(buildDir, 'icon.ico'), createIco(icoPngs));

fs.mkdirSync(path.join(buildDir, 'icons'), { recursive: true });
for (const size of LINUX_SIZES) {
  await resizeTo(size, path.join(buildDir, 'icons', `${size}x${size}.png`));
}

if (process.platform === 'darwin') await createIcns();

console.log(`Icons written to ${buildDir}`);
