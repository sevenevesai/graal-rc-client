import { beforeEach, describe, expect, it, vi } from 'vitest';
import { invoke } from '../../src/lib/ipc';
import { loadPreview, resetPreviewCache } from '../../src/features/file-browser/preview-cache';

vi.mock('../../src/lib/ipc', () => ({ invoke: vi.fn() }));

const download = vi.mocked(invoke as (channel: string, arg: { path: string }) => Promise<unknown>);
const answerWith = (data: string) => download.mockResolvedValue({ success: true, data });

beforeEach(() => {
  resetPreviewCache();
  download.mockReset();
});

describe('loadPreview', () => {
  it('downloads a file once, even when asked twice at the same time', async () => {
    answerWith('AAAA');
    const both = await Promise.all([loadPreview('a.png'), loadPreview('a.png')]);
    expect(both).toEqual(['AAAA', 'AAAA']);
    expect(await loadPreview('a.png')).toBe('AAAA');
    expect(download).toHaveBeenCalledTimes(1);
  });

  it('tries again after a failure', async () => {
    download.mockResolvedValueOnce({ success: false, error: 'No read rights' });
    expect(await loadPreview('a.png')).toBeNull();
    answerWith('AAAA');
    expect(await loadPreview('a.png')).toBe('AAAA');
  });

  it('forgets the oldest preview when full', async () => {
    answerWith('AAAA');
    for (let i = 0; i <= 50; i++) await loadPreview(`${i}.png`);
    download.mockClear();
    await loadPreview('50.png');
    expect(download).not.toHaveBeenCalled();
    await loadPreview('0.png');
    expect(download).toHaveBeenCalledTimes(1);
  });

  it('does not keep a download that a reset overtook', async () => {
    let finish: (result: unknown) => void = () => undefined;
    download.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const fromOldServer = loadPreview('a.png');
    resetPreviewCache();
    finish({ success: true, data: 'OLD' });
    await fromOldServer;

    answerWith('NEW');
    expect(await loadPreview('a.png')).toBe('NEW');
  });
});
