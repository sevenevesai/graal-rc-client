import { Button } from '@mantine/core';
import { needsApproval } from './login-refusal';
import type { ConnectionFailure } from './use-connection';

interface ConnectionFailureDialogProps {
  readonly failure: ConnectionFailure;
  readonly onClose: () => void;
}

/** Explains why a login failed or a session ended, with the steps for an unapproved computer. */
export function ConnectionFailureDialog({ failure, onClose }: ConnectionFailureDialogProps) {
  const waitsForApproval = needsApproval(failure.message);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-slate-800 border border-slate-600 rounded-xl p-6 max-w-md mx-4 shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <span
            className={`material-icons-round text-3xl ${waitsForApproval ? 'text-yellow-500' : 'text-danger'}`}
          >
            {waitsForApproval ? 'security' : 'error'}
          </span>
          <h3 className="text-lg font-semibold text-white">
            {waitsForApproval ? 'Authentication Required' : failure.title}
          </h3>
        </div>

        <p className="text-slate-300 mb-4 break-words">{failure.message}</p>

        {waitsForApproval && (
          <div className="bg-slate-700/50 rounded-lg p-4 mb-4">
            <h4 className="text-yellow-400 font-medium mb-2 flex items-center gap-2">
              <span className="material-icons-round text-sm">info</span>
              What to do:
            </h4>
            <ol className="text-slate-300 text-sm space-y-2 list-decimal list-inside">
              <li>Check your email for an IP approval request from Graal</li>
              <li>Click the approval link in the email</li>
              <li>Return here and try connecting again</li>
            </ol>
          </div>
        )}

        <div className="flex justify-end">
          <Button variant="filled" color={waitsForApproval ? 'yellow' : 'blue'} onClick={onClose}>
            OK
          </Button>
        </div>
      </div>
    </div>
  );
}
