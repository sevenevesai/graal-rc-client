import { formatFileSize } from '../../lib/format';
import type { BackupConfig } from './backup-config';
import { OptionCheckbox } from './OptionCheckbox';
import type { BackupEstimate } from './use-panel-state';

interface OutputOptionsProps {
  config: BackupConfig;
  estimate: BackupEstimate | null;
  onChange: (changes: Partial<BackupConfig>) => void;
  onBrowse: () => void;
}

export function OutputOptions({ config, estimate, onChange, onBrowse }: OutputOptionsProps) {
  return (
    <div className="border-t border-theme-border p-4 space-y-3">
      <div>
        <label className="block text-xs font-medium text-theme-muted mb-1">Output Location</label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={config.outputPath}
            onChange={(event) => onChange({ outputPath: event.target.value })}
            placeholder="Select output folder..."
            className="flex-1 px-3 py-2 text-sm bg-surface-light dark:bg-surface-dark border border-theme-border rounded focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <button
            onClick={onBrowse}
            title="Browse"
            className="px-3 py-2 bg-inset-light dark:bg-inset-dark hover:bg-hover-light dark:hover:bg-hover-dark rounded transition-colors"
          >
            <span className="material-icons-round text-sm">folder_open</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <OptionCheckbox
          label="Create ZIP archive"
          checked={config.createZip}
          onChange={(createZip) => onChange({ createZip })}
        />
        {estimate && (
          <span className="text-xs text-slate-500">
            Est. ~{estimate.files} files, ~{formatFileSize(estimate.size)}
          </span>
        )}
      </div>
    </div>
  );
}
