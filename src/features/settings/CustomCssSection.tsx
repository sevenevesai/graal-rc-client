import React, { useEffect, useState } from 'react';
import {
  applyCustomCssContent,
  exportThemeVariables,
  injectCustomCss,
  removeCustomCss,
} from '../../lib/custom-css';
import { invoke } from '../../lib/ipc';
import { CustomCssEditorDialog } from './CustomCssEditorDialog';
import { SECONDARY_BUTTON_CLASS, SettingRow, Toggle } from './SettingsControls';

type CssStatus = 'loaded' | 'not-found' | 'disabled';

const STATUS_ICON: Record<CssStatus, { icon: string; className: string }> = {
  loaded: { icon: 'check_circle', className: 'text-success' },
  'not-found': { icon: 'warning', className: 'text-warning' },
  disabled: { icon: 'circle', className: 'text-gray-400' },
};

const ACTION_BUTTON_CLASS = `px-3 py-1.5 text-xs flex items-center gap-1.5 ${SECONDARY_BUTTON_CLASS}`;

/** Toggle plus tools for the user's `custom.css`, which lives in the app data folder. */
export const CustomCssSection: React.FC<{
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
}> = ({ enabled, onEnabledChange }) => {
  const [cssPath, setCssPath] = useState('');
  const [status, setStatus] = useState<CssStatus>('disabled');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorContent, setEditorContent] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    invoke('custom-css-get-path').then((r) => setCssPath(r.data));
  }, []);

  useEffect(() => {
    if (!enabled) {
      setStatus('disabled');
      return;
    }
    invoke('custom-css-read').then((r) =>
      setStatus(r.success && r.data !== null ? 'loaded' : 'not-found'),
    );
  }, [enabled]);

  const handleToggle = (next: boolean) => {
    onEnabledChange(next);
    if (next) {
      injectCustomCss().then((result) => setStatus(result.ok ? 'loaded' : 'not-found'));
      invoke('custom-css-start-watching');
    } else {
      removeCustomCss();
      invoke('custom-css-stop-watching');
      setStatus('disabled');
    }
  };

  const openEditor = async () => {
    await invoke('custom-css-ensure-template');
    const result = await invoke('custom-css-read');
    if (result.success) {
      setEditorContent(result.data ?? '');
      setEditorOpen(true);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      await invoke('custom-css-save', { content: editorContent });
      if (enabled) {
        applyCustomCssContent(editorContent);
        setStatus('loaded');
      }
      setEditorOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const reload = async () => {
    const result = await injectCustomCss();
    setStatus(result.ok ? 'loaded' : 'not-found');
  };

  const exportTheme = async () => {
    const target = await invoke('custom-css-export-theme');
    if (target.success && target.data) {
      await invoke('custom-css-save-export', {
        filePath: target.data,
        content: exportThemeVariables(),
      });
    }
  };

  const { icon, className } = STATUS_ICON[status];

  return (
    <>
      <SettingRow
        label="Custom CSS"
        description="Load a custom stylesheet for full UI customization"
      >
        <Toggle checked={enabled} onChange={handleToggle} />
      </SettingRow>

      {enabled && (
        <div className="ml-4 pl-4 border-l-2 border-primary/30 space-y-3">
          <div className="flex items-center gap-2 text-xs">
            <span className={`material-icons-round text-sm ${className}`}>{icon}</span>
            <span className="text-theme-muted">
              {status === 'loaded' ? 'custom.css loaded' : 'custom.css not found'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={openEditor} className={ACTION_BUTTON_CLASS}>
              <span className="material-icons-round text-sm">edit</span>
              Edit Custom CSS
            </button>
            <button onClick={reload} className={ACTION_BUTTON_CLASS}>
              <span className="material-icons-round text-sm">refresh</span>
              Reload
            </button>
            <button onClick={exportTheme} className={ACTION_BUTTON_CLASS}>
              <span className="material-icons-round text-sm">download</span>
              Export Theme
            </button>
          </div>

          <p className="text-[10px] text-gray-400 dark:text-gray-500 leading-relaxed">
            {cssPath ? `File: ${cssPath}` : 'Saves to app data folder.'} Changes are applied live.
          </p>
        </div>
      )}

      {editorOpen && (
        <CustomCssEditorDialog
          path={cssPath}
          content={editorContent}
          saving={saving}
          applyOnSave={enabled}
          onChange={setEditorContent}
          onSave={save}
          onClose={() => setEditorOpen(false)}
        />
      )}
    </>
  );
};
