import { useState } from 'react';
import { invoke } from '../../lib/ipc';
import { useRemoteDraft, type RemoteDraft } from '../../lib/use-remote-draft';
import { loadSettings } from '../settings/app-settings';
import { parseAttributeLines } from './attribute-lines';
import type { PlayerProps } from './player-types';

/** Only flags and weapons can be edited; the rest of `props` is for display. */
export interface EditableAttributes {
  props: PlayerProps;
  /** One flag per line. */
  flags: string;
  /** One weapon per line. */
  weapons: string;
}

function toEditable(props: PlayerProps): EditableAttributes {
  return { props, flags: props.flags.join('\n'), weapons: props.weapons.join('\n') };
}

export function usePlayerAttributes(
  account: string,
  cachedProps: PlayerProps | undefined,
  onSynced: (props: PlayerProps) => void,
): RemoteDraft<EditableAttributes> {
  const [initial] = useState(() => cachedProps && toEditable(cachedProps));

  return useRemoteDraft({
    initial,
    load: async () => {
      const settings = loadSettings();
      const result = await invoke('get-player-props', {
        account,
        skipBackup: !settings.autoBackupPlayerProps,
        capturePackets: settings.debugCapturePlayerProps,
      });
      if (!result.success) throw new Error(result.error);
      return toEditable(result.props);
    },
    save: async ({ props, flags, weapons }) => {
      const result = await invoke('set-player-props', {
        account,
        props: {
          world: props.world,
          chests: props.chests,
          flags: parseAttributeLines(flags),
          weapons: parseAttributeLines(weapons),
        },
        skipBackup: !loadSettings().autoBackupPlayerProps,
      });
      if (!result.success) throw new Error(result.error);
    },
    isEqual: (a, b) => a.flags === b.flags && a.weapons === b.weapons,
    reloadAfterSave: true,
    onSynced: ({ props }) => onSynced(props),
  });
}
