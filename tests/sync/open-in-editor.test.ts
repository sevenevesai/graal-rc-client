import * as fs from 'node:fs';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { openInEditor } from '../../electron/services/open-in-editor';
import { temporaryWorkspace } from './fakes';

it('passes a folder with shell characters as one argument to a custom command', async () => {
  const folder = path.join(temporaryWorkspace(), 'R&D $HOME (new)');
  fs.mkdirSync(folder);
  const script = "require('fs').writeFileSync(process.argv[1] + '/opened', process.argv[1])";

  openInEditor({
    path: folder,
    editor: 'custom',
    customCommand: `"${process.execPath}" -e "${script}"`,
  });

  await vi.waitFor(
    () => expect(fs.readFileSync(path.join(folder, 'opened'), 'utf-8')).toBe(folder),
    5000,
  );
});

it('refuses an unknown editor', () => {
  expect(() => openInEditor({ path: '.', editor: '' })).toThrow('No editor configured');
});
