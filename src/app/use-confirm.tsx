import { useState, type ReactNode } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useStableCallback } from '../lib/use-stable-callback';

interface ConfirmRequest {
  readonly title: string;
  readonly message: string;
  readonly confirmText: string;
}

export type Confirm = (request: ConfirmRequest) => Promise<boolean>;

/** Ask before something is lost: `if (!(await confirm({ ... }))) return;`. Render `dialog` once. */
export function useConfirm(): { confirm: Confirm; dialog: ReactNode } {
  const [pending, setPending] = useState<{
    request: ConfirmRequest;
    answer: (confirmed: boolean) => void;
  } | null>(null);

  const confirm = useStableCallback((request: ConfirmRequest) => {
    pending?.answer(false);
    return new Promise<boolean>((resolve) => {
      const answer = (confirmed: boolean) => {
        setPending(null);
        resolve(confirmed);
      };
      setPending({ request, answer });
    });
  });

  const dialog = pending && (
    <ConfirmDialog
      isOpen
      danger
      {...pending.request}
      onConfirm={() => pending.answer(true)}
      onCancel={() => pending.answer(false)}
    />
  );
  return { confirm, dialog };
}
