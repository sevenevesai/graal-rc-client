import { useState } from 'react';
import { invoke } from '../../lib/ipc';
import { useRemoteDraft, type RemoteDraft } from '../../lib/use-remote-draft';
import { folderAccessToText, textToFolderAccess } from './player-rights';
import type { PlayerRights } from './player-types';

export interface EditableRights {
  /** The server's answer these values came from. */
  source: PlayerRights;
  /** Bitmask, see `RIGHT_DEFINITIONS`. */
  rights: number;
  ipRange: string;
  /** One folder rule per line. */
  folders: string;
}

function toEditable(source: PlayerRights): EditableRights {
  return {
    source,
    rights: source.rights,
    ipRange: source.ipRange,
    folders: folderAccessToText(source.folderAccess),
  };
}

export function usePlayerRights(
  account: string,
  cachedRights: PlayerRights | undefined,
  onSynced: (rights: PlayerRights) => void,
): RemoteDraft<EditableRights> {
  const [initial] = useState(() => cachedRights && toEditable(cachedRights));

  return useRemoteDraft({
    initial,
    load: async () => {
      const result = await invoke('get-player-rights', { account });
      if (!result.success) throw new Error(result.error);
      return toEditable(result.rights);
    },
    save: async ({ rights, ipRange, folders }) => {
      const result = await invoke('set-player-rights', {
        account,
        rights,
        ipRange,
        folderAccess: textToFolderAccess(folders),
      });
      if (!result.success) throw new Error(result.error);
    },
    isEqual: (a, b) => a.rights === b.rights && a.ipRange === b.ipRange && a.folders === b.folders,
    reloadAfterSave: true,
    onSynced: ({ source }) => onSynced(source),
  });
}
