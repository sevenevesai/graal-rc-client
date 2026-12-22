import { useEffect, useState } from 'react';
import type { RestoreProgress } from '../../../shared/backup';

type Outcome<T> = ({ success: true } & T) | { success: false; error: string };

/** The requests that restoring one kind of archive takes. Must be a stable object. */
export interface RestoreOperations<Archive, Selection, Results> {
  /** Resolves with a null path when the user closes the file dialog. */
  readonly chooseArchive: () => Promise<Outcome<{ path: string | null }>>;
  readonly readArchive: (archivePath: string) => Promise<Outcome<{ result: Archive }>>;
  readonly restore: (
    archivePath: string,
    selection: Selection,
  ) => Promise<Outcome<{ results: Results }>>;
  readonly cancel: () => Promise<unknown>;
  readonly onProgress: (listener: (progress: RestoreProgress) => void) => () => void;
}

export type RestoreState<Archive, Results> =
  | { readonly phase: 'select' }
  | { readonly phase: 'reading'; readonly archivePath: string }
  | { readonly phase: 'preview'; readonly archivePath: string; readonly archive: Archive }
  | { readonly phase: 'restoring'; readonly progress: RestoreProgress }
  | { readonly phase: 'complete'; readonly results: Results }
  | { readonly phase: 'failed'; readonly title: string; readonly message: string };

/** Steps of a restore: choose an archive, look at its contents, upload the selection. */
export function useArchiveRestore<Archive, Selection, Results>(
  operations: RestoreOperations<Archive, Selection, Results>,
) {
  const [state, setState] = useState<RestoreState<Archive, Results>>({ phase: 'select' });

  useEffect(
    () =>
      operations.onProgress((progress) => {
        setState((current) =>
          current.phase === 'restoring' ? { phase: 'restoring', progress } : current,
        );
      }),
    [operations],
  );

  const fail = (title: string, message: string) => setState({ phase: 'failed', title, message });

  const chooseArchive = async () => {
    const choice = await operations.chooseArchive();
    if (!choice.success) return fail('Could Not Open Archive', choice.error);
    const archivePath = choice.path;
    if (!archivePath) return;

    setState({ phase: 'reading', archivePath });
    const reading = await operations.readArchive(archivePath);
    if (!reading.success) return fail('Validation Failed', reading.error);
    setState({ phase: 'preview', archivePath, archive: reading.result });
  };

  const restore = async (archivePath: string, selection: Selection) => {
    const progress: RestoreProgress = { phase: 'uploading', message: 'Starting restore...' };
    setState({ phase: 'restoring', progress });
    const outcome = await operations.restore(archivePath, selection);
    if (!outcome.success) return fail('Restore Failed', outcome.error);
    setState({ phase: 'complete', results: outcome.results });
  };

  const chooseAgain = () => setState({ phase: 'select' });

  return { state, chooseArchive, chooseAgain, restore };
}
