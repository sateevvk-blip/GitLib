import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';
import path from 'node:path';
import { mkdir, readdir, rename, rm } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { z } from 'zod';
import { config } from '../config.js';
import { GithubError, ValidationError } from '../errors.js';
import { normalizeRepoInput } from '../../shared/normalize.js';
import { githubFetch } from './client.js';

const releaseSchema = z.object({
  tag_name: z.string(),
  assets: z.array(z.object({ id: z.number().int().positive(), name: z.string(), size: z.number().int().positive() })),
});

export function copyFolder(fullName: string) {
  return path.join(config.dataDir, 'downloads', normalizeRepoInput(fullName).key);
}

export async function localCopies(folder: string) {
  await mkdir(folder, { recursive: true });
  const files = (await readdir(folder, { withFileTypes: true }))
    .filter(entry => entry.isFile() && !entry.name.startsWith('.')).map(entry => entry.name);
  return { folder, files };
}

export async function openCopies(fullName: string) {
  const { folder, files } = await localCopies(copyFolder(fullName));
  if (!files.length) throw new ValidationError('В папке нет скачанных файлов');
  try {
    if (process.platform === 'win32') {
      const child = spawn('explorer.exe', [folder], { stdio: 'ignore', detached: true });
      await once(child, 'spawn');
      child.unref();
    } else {
      await promisify(execFile)(process.platform === 'darwin' ? 'open' : 'xdg-open', [folder]);
    }
  } catch {
    throw new ValidationError('Не удалось открыть папку ' + folder);
  }
}

export async function latestRelease(base: string, token: string) {
  const response = await githubFetch(base + '/releases/latest', token).catch(error => {
    if (error instanceof GithubError && error.code === 'not_found') {
      throw new GithubError('Стабильный релиз не найден или нет доступа к нему.', 'not_found', 404);
    }
    throw error;
  });
  const release = releaseSchema.parse(await response.json());
  return {
    version: release.tag_name,
    assets: release.assets.filter(a => /^[\w.+-]{1,180}\.(exe|msi|dmg|pkg|deb|rpm|appimage|zip|tar\.gz|msix|apk)$/i.test(a.name)),
  };
}

export async function saveCopy(fullName: string, token: string, assetId?: number | string) {
  const folder = copyFolder(fullName);
  const base = 'https://api.github.com/repos/' + normalizeRepoInput(fullName).key;
  let name: string;
  let url: string;
  let expected: number | undefined;
  if (assetId !== undefined) {
    const release = await latestRelease(base, token);
    let asset = release.assets.find(a => a.id === assetId);
    if (typeof assetId === 'string') {
      const { files } = await localCopies(folder);
      if (!files.includes(assetId)) throw new ValidationError('Нет локальной копии');
      const variant = (file: string) => file.replace(/\d+\.\d+(?:\.\d+)*/g, '{version}');
      const previous = variant(assetId.replace(/^\d+-/, ''));
      const matches = release.assets.filter(a => variant(a.name) === previous);
      if (matches.length !== 1) throw new ValidationError('Выберите файл вручную через «Проверить установщики».');
      asset = matches[0];
    }
    if (!asset) throw new ValidationError('Список файлов изменился. Проверьте релиз ещё раз.');
    name = asset.id + '-' + asset.name;
    expected = asset.size;
    url = base + '/releases/assets/' + asset.id;
  } else {
    const response = await githubFetch(base + '/commits/HEAD', token, 'application/vnd.github.sha');
    const sha = z.string().regex(/^[a-f0-9]{40}$/).parse((await response.text()).trim());
    name = 'skills-' + sha + '.zip';
    url = base + '/zipball/' + sha;
  }
  const { files } = await localCopies(folder);
  if (files.includes(name)) return { name, updated: false };
  const limit = 2 ** 31;
  const temp = path.join(folder, '.' + randomUUID());
  try {
    const response = await githubFetch(url, token, assetId ? 'application/octet-stream' : undefined, 300_000);
    if (!response.body) throw new ValidationError('GitHub вернул пустой файл');
    let bytes = 0;
    await pipeline(response.body, async function* (source) {
      for await (const chunk of source) {
        bytes += chunk.length;
        if (bytes > limit) throw new ValidationError('Размер файла превышает 2 ГиБ');
        yield chunk;
      }
    }, createWriteStream(temp, { flags: 'wx', mode: 0o600 }));
    if (!bytes || (expected !== undefined && bytes !== expected)) {
      throw new GithubError('Файл загружен не полностью', 'incomplete', 502);
    }
    await rename(temp, path.join(folder, name));
    return { name, updated: true };
  } finally {
    await rm(temp, { force: true });
  }
}
