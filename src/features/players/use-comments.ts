import { invoke } from '../../lib/ipc';
import { commaTextToPlain, plainToCommaText } from '../../lib/comma-text';
import { useRemoteDraft, type RemoteDraft } from '../../lib/use-remote-draft';

interface CommentsOptions {
  initial?: string;
  onSynced?: (comments: string) => void;
}

/** Staff comments on an account, or on any other name staff keep notes under. */
export function useComments(name: string, options?: CommentsOptions): RemoteDraft<string> {
  return useRemoteDraft({
    ...options,
    load: async () => {
      const result = await invoke('get-comments', { name });
      if (!result.success) throw new Error(result.error);
      return commaTextToPlain(result.comments);
    },
    save: async (comments) => {
      const result = await invoke('set-comments', { name, comments: plainToCommaText(comments) });
      if (!result.success) throw new Error(result.error);
    },
  });
}
