import type { ScriptExportFormat, ScriptNames } from '../../../shared/backup';
import { countScripts, selectedScripts, type BackupConfig } from './backup-config';
import { OptionCheckbox } from './OptionCheckbox';
import { SCRIPT_GROUPS } from './script-groups';
import { ScriptPicker } from './ScriptPicker';

interface ScriptsSectionProps {
  config: BackupConfig;
  scripts: ScriptNames;
  ncConnected: boolean;
  onChange: (changes: Partial<BackupConfig>) => void;
}

export function ScriptsSection({ config, scripts, ncConnected, onChange }: ScriptsSectionProps) {
  return (
    <div className="space-y-4">
      <GroupToggles
        config={config}
        scripts={scripts}
        ncConnected={ncConnected}
        onChange={onChange}
      />
      <FormatChoice
        format={config.scriptExportFormat}
        onChange={(scriptExportFormat) => onChange({ scriptExportFormat })}
      />
      <div className="flex items-center justify-between">
        <OptionCheckbox
          label="Select all scripts"
          checked={config.allScripts}
          disabled={!ncConnected}
          onChange={(allScripts) => onChange({ allScripts })}
        />
        <span className="text-sm text-slate-500">
          {countScripts(selectedScripts(config, scripts))} scripts selected
        </span>
      </div>
      {!config.allScripts && ncConnected && (
        <ScriptPicker
          scripts={scripts}
          selected={config.selectedScripts}
          onChange={(selection) => onChange({ selectedScripts: selection })}
        />
      )}
      {!ncConnected && <NpcServerWarning />}
    </div>
  );
}

function GroupToggles({ config, scripts, ncConnected, onChange }: ScriptsSectionProps) {
  const { includedGroups } = config;
  return (
    <div className="flex flex-wrap gap-2">
      {SCRIPT_GROUPS.map(({ group, label, icon, textColor, activeBox }) => (
        <label
          key={group}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors ${
            includedGroups[group]
              ? activeBox
              : 'bg-surface-light dark:bg-surface-dark border-theme-border'
          } ${ncConnected ? '' : 'opacity-50 cursor-not-allowed'}`}
        >
          <input
            type="checkbox"
            checked={includedGroups[group]}
            onChange={(event) =>
              onChange({ includedGroups: { ...includedGroups, [group]: event.target.checked } })
            }
            disabled={!ncConnected}
            className={`w-4 h-4 rounded ${textColor}`}
          />
          <span className={`material-icons-round text-sm ${textColor}`}>{icon}</span>
          <span className="text-sm">{label}</span>
          <span className="text-xs text-slate-400">({scripts[group].length})</span>
        </label>
      ))}
    </div>
  );
}

function FormatChoice(props: {
  format: ScriptExportFormat;
  onChange: (format: ScriptExportFormat) => void;
}) {
  const option = (format: ScriptExportFormat, label: string) => (
    <label className="flex items-center gap-1.5 cursor-pointer">
      <input
        type="radio"
        name="exportFormat"
        checked={props.format === format}
        onChange={() => props.onChange(format)}
        className="w-4 h-4 text-primary"
      />
      <span className="text-sm">{label}</span>
      {format === 'graal' && (
        <span
          className="text-xs text-slate-400"
          title="Upload-compatible format with metadata. Only this format can be restored."
        >
          upload-ready
        </span>
      )}
    </label>
  );
  return (
    <div className="flex items-center gap-4 p-3 bg-surface-light dark:bg-surface-dark rounded-lg">
      <span className="text-sm font-medium text-theme-muted">Export Format:</span>
      <div className="flex gap-3">
        {option('graal', 'Graal (.txt)')}
        {option('gs2', 'Script Only (.gs2)')}
      </div>
    </div>
  );
}

function NpcServerWarning() {
  return (
    <div className="p-4 bg-warning/10 border border-warning/30 rounded-lg">
      <div className="flex items-center gap-2 text-warning">
        <span className="material-icons-round">warning</span>
        <span className="font-medium">NC Connection Required</span>
      </div>
      <p className="text-sm text-warning mt-1">
        Scripts backup requires an active NC (NPC Control) connection. You can still backup files
        from the Folders tab.
      </p>
    </div>
  );
}
