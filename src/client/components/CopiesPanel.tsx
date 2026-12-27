import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { errorMessage, toast } from '../lib/toast';

export function CopiesPanel({ id, online }: { id: string; online: boolean }) {
  const local = useQuery({ queryKey: ['copies', id], queryFn: () => api.copies(id) });
  const release = useMutation({ mutationFn: () => api.release(id) });
  const open = useMutation({
    mutationFn: () => api.openCopies(id),
    onError: (error) => toast('error', errorMessage(error)),
  });
  const save = useMutation({
    mutationFn: (assetId?: number | string) => api.saveCopy(id, assetId),
    onSuccess: ({ updated }) => {
      toast('info', updated ? 'Копия сохранена' : 'Уже загружена последняя версия');
      void local.refetch();
    },
    onError: (error) => toast('error', errorMessage(error)),
  });
  const busy = !online || save.isPending || release.isPending;
  return (
    <section className="panel copies-panel">
      <div className="panel-head"><h2>Локальные копии</h2></div>
      <p>Скиллы сохраняются вместе со всем репозиторием в ZIP.</p>
      <button className="btn" disabled={busy} onClick={() => save.mutate(undefined)}>
        {local.data?.files.some(file => file.startsWith('skills-')) ? 'Проверить и обновить ZIP' : 'Скачать ZIP'}
      </button>
      <button className="btn" disabled={busy} onClick={() => release.mutate()}>
        {release.isPending ? 'Проверяю…' : 'Проверить установщики'}
      </button>
      {release.error && <p role="alert">{errorMessage(release.error)}</p>}
      {release.data && <>
        <p>Релиз {release.data.version} · {release.data.assets.length || 'Нет подходящих файлов'}</p>
        {release.data.assets.map(asset => {
          const saved = local.data?.files.includes(asset.id + '-' + asset.name);
          return <p key={asset.id}>
            <button className="btn btn-sm" disabled={busy || saved} onClick={() => save.mutate(asset.id)}>
              {saved ? 'Сохранён' : 'Скачать'} · {asset.name}
            </button>
          </p>;
        })}
      </>}
      {save.isPending && <p role="status">Загрузка…</p>}
      {local.error && <p role="alert">{errorMessage(local.error)}</p>}
      {local.data && local.data.files.length > 0 && <>
        <button className="btn" title={local.data.folder} disabled={open.isPending} onClick={() => open.mutate()}>
          Открыть папку
        </button>
        <ul>{local.data.files.map(file => <li key={file}>
          {file}{' '}
          {/^\d+-/.test(file) && (
            <button className="btn btn-sm" disabled={busy} onClick={() => save.mutate(file)}>
              Проверить и обновить
            </button>
          )}
        </li>)}</ul>
      </>}
    </section>
  );
}
