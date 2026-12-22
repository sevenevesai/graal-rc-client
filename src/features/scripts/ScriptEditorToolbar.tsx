import type { ScriptKind } from '../../../shared/scripts';
import { SCRIPT_KINDS } from './script-kinds';

export type ScriptViewMode = 'script' | 'flags';

interface ScriptEditorToolbarProps {
  kind: ScriptKind;
  name: string;
  viewMode: ScriptViewMode;
  /** Absent when the script has no flags view to switch to. */
  onViewModeChange?: (mode: ScriptViewMode) => void;
  isScriptModified: boolean;
  areFlagsModified: boolean;
  /** Weapons only. */
  image?: { value: string; onChange: (image: string) => void };
  readOnly: boolean;
  isSaving: boolean;
  onSave: () => void;
  onClose?: () => void;
}

export function ScriptEditorToolbar({
  kind,
  name,
  viewMode,
  onViewModeChange,
  isScriptModified,
  areFlagsModified,
  image,
  readOnly,
  isSaving,
  onSave,
  onClose,
}: ScriptEditorToolbarProps) {
  const { icon, label, color } = SCRIPT_KINDS[kind];
  const isModified = viewMode === 'flags' ? areFlagsModified : isScriptModified;

  return (
    <div className="flex items-center justify-between px-4 py-2 bg-surface-light dark:bg-surface-dark border-b border-theme-border">
      <div className="flex items-center gap-3">
        <span className={`material-icons-round text-lg ${color}`}>
          {viewMode === 'flags' ? 'flag' : icon}
        </span>
        <span className="text-xs text-gray-500 dark:text-slate-500 uppercase tracking-wider">
          {viewMode === 'flags' ? 'Flags' : label}
        </span>
        <span className="font-medium text-theme-text">{name}</span>
        {isModified && <span className="w-2 h-2 rounded-full bg-warning" title="Unsaved changes" />}
      </div>

      <div className="flex items-center gap-2">
        {image && (
          <label className="flex items-center gap-2 mr-4 text-xs text-gray-500 dark:text-slate-500">
            Image:
            <input
              type="text"
              value={image.value}
              onChange={(e) => image.onChange(e.target.value)}
              className="px-2 py-1 text-sm bg-surface-light dark:bg-surface-dark border border-input-light dark:border-input-dark rounded focus:outline-none focus:ring-1 focus:ring-primary w-40"
              placeholder="weapon.png"
              disabled={readOnly}
            />
          </label>
        )}

        {onViewModeChange && (
          <div className="flex items-center bg-inset-light dark:bg-inset-dark rounded-lg p-0.5 mr-2">
            <ViewModeButton
              label="Script"
              icon="code"
              isActive={viewMode === 'script'}
              isModified={isScriptModified}
              onClick={() => onViewModeChange('script')}
            />
            <ViewModeButton
              label="Flags"
              icon="flag"
              isActive={viewMode === 'flags'}
              isModified={areFlagsModified}
              onClick={() => onViewModeChange('flags')}
            />
          </div>
        )}

        <button
          onClick={onSave}
          disabled={readOnly || isSaving || !isModified}
          className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            isModified && !readOnly
              ? 'bg-primary text-white hover:bg-primary-dark'
              : 'bg-inset-light dark:bg-inset-dark text-gray-400 dark:text-slate-500 cursor-not-allowed'
          }`}
          title="Save (Ctrl+S)"
        >
          <span className={`material-icons-round text-sm ${isSaving ? 'animate-spin' : ''}`}>
            {isSaving ? 'sync' : 'save'}
          </span>
          Save
        </button>

        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-theme-muted hover:bg-hover-light dark:hover:bg-hover-dark transition-colors"
            title="Close (Ctrl+W)"
          >
            <span className="material-icons-round text-lg">close</span>
          </button>
        )}
      </div>
    </div>
  );
}

interface ViewModeButtonProps {
  label: string;
  icon: string;
  isActive: boolean;
  isModified: boolean;
  onClick: () => void;
}

function ViewModeButton({ label, icon, isActive, isModified, onClick }: ViewModeButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-sm font-medium transition-colors ${
        isActive
          ? 'bg-white dark:bg-slate-600 text-theme-text shadow-sm'
          : 'text-theme-muted hover:text-gray-700 dark:hover:text-slate-300'
      }`}
    >
      <span className="material-icons-round text-sm">{icon}</span>
      {label}
      {isModified && !isActive && <span className="w-1.5 h-1.5 rounded-full bg-warning" />}
    </button>
  );
}
