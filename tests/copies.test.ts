import { expect, it, vi } from 'vitest';
import { config } from '../src/server/config.js';
import { copyFolder, latestRelease, localCopies, openCopies, saveCopy } from '../src/server/github/copies.js';
import { tempDataDir } from './helpers.js';

it('повторная проверка пропускает скачанное, обрыв оставляет старый установщик', async () => {
  const previous = config.dataDir;
  config.dataDir = tempDataDir();
  const repo = 'octo/example';
  const release = (id: number) => Response.json({
    tag_name: 'v' + id, assets: [{ id, name: 'app-' + id + '.0.dmg', size: 3 }],
  });
  const download = new Response('abc');
  const buffer = vi.spyOn(download, 'arrayBuffer');
  const fetch = vi.fn()
    .mockResolvedValueOnce(release(1)).mockResolvedValueOnce(download)
    .mockResolvedValueOnce(release(1))
    .mockResolvedValueOnce(release(2)).mockResolvedValueOnce(new Response('ab'))
    .mockResolvedValueOnce(release(2)).mockResolvedValueOnce(new Response('xyz'));
  vi.stubGlobal('fetch', fetch);
  try {
    await expect(openCopies(repo)).rejects.toThrow('нет скачанных файлов');
    const first = await saveCopy(repo, '', 1);
    expect((await saveCopy(repo, '', first.name)).updated).toBe(false);
    await expect(saveCopy(repo, '', first.name)).rejects.toThrow('не полностью');
    expect((await localCopies(copyFolder(repo))).files).toEqual([first.name]);
    expect((await saveCopy(repo, '', first.name)).name).toBe('2-app-2.0.dmg');
    expect(buffer).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(7);
  } finally {
    vi.unstubAllGlobals();
    config.dataDir = previous;
  }
});

it('404 релиза не означает отсутствие репозитория', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
  try {
    await expect(latestRelease('https://api.github.com/repos/octo/example', '')).rejects.toThrow('Стабильный релиз');
  } finally {
    vi.unstubAllGlobals();
  }
});
