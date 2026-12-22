import { describe, expect, it } from 'vitest';
import {
  editorLanguage,
  fileExtension,
  fileIcon,
  imageDataUrl,
  isPreviewable,
} from '../../src/features/file-browser/file-types';
import { countLabel, formatFileSize, formatModTime } from '../../src/lib/format';

describe('file types', () => {
  it('reads the extension in lower case', () => {
    expect(fileExtension('Tiles.PNG')).toBe('png');
    expect(fileExtension('archive.tar.gz')).toBe('gz');
    expect(fileExtension('png')).toBe('');
  });

  it('previews images and animations', () => {
    expect(isPreviewable('head1.png')).toBe(true);
    expect(isPreviewable('walk.gani')).toBe(true);
    expect(isPreviewable('start.nw')).toBe(false);
  });

  it('has defaults for unknown types', () => {
    expect(fileIcon('data.xyz')).toBe('insert_drive_file');
    expect(editorLanguage('data.xyz')).toBe('plaintext');
  });

  it('labels image data with its type', () => {
    expect(imageDataUrl('a.JPG', 'AAAA')).toBe('data:image/jpeg;base64,AAAA');
    expect(imageDataUrl('a.png', 'AAAA')).toBe('data:image/png;base64,AAAA');
  });
});

describe('formatting', () => {
  it('scales sizes to a readable unit', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(1023)).toBe('1023 B');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(5 * 1024 ** 4)).toBe('5120.0 GB');
  });

  it('shows a dash for an unknown time', () => {
    expect(formatModTime(0)).toBe('-');
    expect(formatModTime(1_700_000_000)).toContain('2023');
  });

  it('counts in singular and plural', () => {
    expect(countLabel(1, 'file')).toBe('1 file');
    expect(countLabel(0, 'file')).toBe('0 files');
  });
});
