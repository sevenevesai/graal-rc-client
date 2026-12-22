import { useEffect, useState } from 'react';
import type { SnapshotArea, SnapshotFormat, SnapshotListing } from '../../../shared/backup';
import { invoke } from '../../lib/ipc';

export interface SnapshotSelection {
  readonly location: 'original' | 'history';
  readonly stamp: string;
}

/** An object, so that two snapshots with the same text still count as different ones. */
export interface SnapshotContent {
  readonly text: string;
}

/** The snapshots of one area, and the content of the selected one. */
export function useSnapshots(
  area: SnapshotArea,
  entity: string | undefined,
  format: SnapshotFormat,
) {
  const [listing, setListing] = useState<SnapshotListing | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [selection, setSelection] = useState<SnapshotSelection | null>(null);
  /** The previous content stays while the next one loads, so the editor keeps its models. */
  const [content, setContent] = useState<SnapshotContent | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    void invoke('backup-list-snapshots', { area, entity }).then((result) => {
      if (!isCurrent) return;
      if (!result.success) return setListError(result.error);
      setListing(result.listing);
      setSelection(mostUsefulSnapshot(result.listing));
    });
    return () => {
      isCurrent = false;
    };
  }, [area, entity]);

  useEffect(() => {
    if (!selection) return;
    let isCurrent = true;
    setIsReading(true);
    setReadError(null);
    void invoke('backup-read-snapshot', { area, entity, format, ...selection }).then((result) => {
      if (!isCurrent) return;
      setIsReading(false);
      if (result.success) setContent({ text: result.content });
      else setReadError(result.error);
    });
    return () => {
      isCurrent = false;
    };
  }, [selection, area, entity, format]);

  return { listing, listError, selection, select: setSelection, content, readError, isReading };
}

/** The latest read is never offered: it equals what the panel already shows. */
function mostUsefulSnapshot({ history, original }: SnapshotListing): SnapshotSelection | null {
  if (history.length > 0) return { location: 'history', stamp: history[0].stamp };
  return original ? { location: 'original', stamp: original.stamp } : null;
}
