import React from 'react';
import { lintCommand } from './lint-command';

/** A hint under a command input when the command looks wrong. */
export const CommandWarning: React.FC<{ command: string }> = ({ command }) => {
  const warning = lintCommand(command);
  if (!warning) return null;
  return (
    <p className="text-xs text-warning mt-1.5 flex items-center gap-1">
      <span className="material-icons-round" style={{ fontSize: '14px' }}>
        warning
      </span>
      {warning}
    </p>
  );
};
