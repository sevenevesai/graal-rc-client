import React from 'react';
import type { AppSettings, UpdateSetting } from './app-settings';
import { NumberInput, SettingRow, Toggle } from './SettingsControls';

type BooleanSettingKey = {
  [K in keyof AppSettings]: AppSettings[K] extends boolean ? K : never;
}[keyof AppSettings];

const EDITOR_TOGGLES: readonly {
  key: BooleanSettingKey;
  label: string;
  description: string;
}[] = [
  {
    key: 'editorMinimap',
    label: 'Show Minimap',
    description: 'Display code minimap on the right side',
  },
  {
    key: 'editorLineNumbers',
    label: 'Show Line Numbers',
    description: 'Display line numbers in the gutter',
  },
  {
    key: 'editorWordWrap',
    label: 'Word Wrap',
    description: 'Wrap long lines instead of scrolling',
  },
  {
    key: 'openScriptsInNewWindow',
    label: 'Pop-out Scripts',
    description: 'Open scripts in separate windows instead of tabs',
  },
  {
    key: 'showScriptSaveToasts',
    label: 'Save Notifications',
    description: 'Show toast notifications when scripts are saved',
  },
];

export const EditorTab: React.FC<{
  settings: AppSettings;
  onUpdate: UpdateSetting;
}> = ({ settings, onUpdate }) => (
  <div className="space-y-5">
    <SettingRow label="Font Size" description="Editor font size">
      <NumberInput
        value={settings.editorFontSize}
        onChange={(v) => onUpdate('editorFontSize', v)}
        min={10}
        max={32}
        suffix="px"
      />
    </SettingRow>

    <SettingRow label="Tab Width" description="Number of spaces per tab">
      <NumberInput
        value={settings.editorTabSize}
        onChange={(v) => onUpdate('editorTabSize', v)}
        min={1}
        max={8}
        suffix="spaces"
      />
    </SettingRow>

    <div className="border-t border-theme-border pt-5 space-y-4">
      {EDITOR_TOGGLES.map(({ key, label, description }) => (
        <SettingRow key={key} label={label} description={description}>
          <Toggle checked={settings[key]} onChange={(checked) => onUpdate(key, checked)} />
        </SettingRow>
      ))}
    </div>
  </div>
);
