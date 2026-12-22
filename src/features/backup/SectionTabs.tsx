import type { BackupSection } from './backup-config';

interface SectionTabsProps {
  section: BackupSection;
  ncConnected: boolean;
  onSelect: (section: BackupSection) => void;
  /** Restore what the open tab backs up. */
  onRestore: () => void;
}

export function SectionTabs({ section, ncConnected, onSelect, onRestore }: SectionTabsProps) {
  const isScripts = section === 'scripts';
  const canRestore = !isScripts || ncConnected;
  const restoreLabel = isScripts ? 'Restore Scripts' : 'Restore Files';

  const tab = (value: BackupSection, label: string) => (
    <button
      onClick={() => onSelect(value)}
      className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
        section === value
          ? 'border-primary text-primary'
          : 'border-transparent text-slate-500 hover:text-slate-700'
      }`}
    >
      {label}
      {value === 'scripts' && !ncConnected && (
        <span className="ml-1.5 text-xs text-warning">(NC required)</span>
      )}
    </button>
  );

  return (
    <div className="flex border-b border-theme-border px-4">
      {tab('scripts', 'Scripts')}
      {tab('folders', 'Folders')}
      <div className="ml-auto flex items-center">
        <button
          onClick={onRestore}
          disabled={!canRestore}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg transition-colors ${
            canRestore
              ? 'text-theme-muted hover:bg-hover-light dark:hover:bg-hover-dark'
              : 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
          }`}
          title={
            canRestore
              ? `Restore ${isScripts ? 'scripts' : 'files'} from a backup archive`
              : 'NC connection required'
          }
        >
          <span className="material-icons-round text-base">upload_file</span>
          <span>{restoreLabel}</span>
        </button>
      </div>
    </div>
  );
}
