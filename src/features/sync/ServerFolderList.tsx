import React from 'react';
import { useServerFolders } from './use-server-folders';

interface ServerFolderListProps {
  className: string;
  /** Renders one top-level folder. */
  children: (folder: string) => React.ReactNode;
}

export const ServerFolderList: React.FC<ServerFolderListProps> = ({ className, children }) => {
  const folders = useServerFolders();
  return (
    <div className={`overflow-auto border border-theme-border rounded-lg ${className}`}>
      {folders === null && (
        <div className="p-3 flex items-center gap-2 text-slate-500">
          <span className="material-icons-round text-sm animate-spin">sync</span>
          <span className="text-sm">Loading folders...</span>
        </div>
      )}
      {folders?.length === 0 && <p className="p-3 text-sm text-slate-500">No folders available</p>}
      {folders?.map(children)}
    </div>
  );
};
