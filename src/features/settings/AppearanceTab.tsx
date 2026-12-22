import React, { useState } from 'react';
import { THEME_PRESETS } from '../../lib/theme-presets';
import type { ThemePreset } from '../../lib/theme-presets';
import {
  DEFAULT_ACCENT,
  applyAccentColor,
  applyThemeVariables,
  applyUiFont,
  applyWindowOpacity,
} from './app-settings';
import type { AppSettings, UpdateSetting } from './app-settings';
import {
  ACCENT_PRESETS,
  EDITOR_FONTS,
  HEX_COLOR_PATTERN,
  THEME_COLOR_FIELDS,
  UI_FONTS,
} from './appearance-options';
import { CustomCssSection } from './CustomCssSection';
import { FontRows } from './FontRows';
import { INPUT_CLASS, SettingRow } from './SettingsControls';
import { ThemeColorRow } from './ThemeColorRow';

const DIVIDER = <div className="border-t border-theme-border pt-5" />;

const SECONDARY_ACTION_CLASS =
  'text-theme-muted hover:text-gray-700 dark:hover:text-gray-200 border border-input-light dark:border-input-dark rounded-lg hover:bg-hover-light dark:hover:bg-hover-dark transition-colors';

/** Every change previews live; the dialog reverts to the saved values on cancel. */
export const AppearanceTab: React.FC<{
  settings: AppSettings;
  onUpdate: UpdateSetting;
}> = ({ settings, onUpdate }) => {
  const [showThemeColors, setShowThemeColors] = useState(false);
  const currentAccent = settings.accentColor || DEFAULT_ACCENT;
  const hasAnyThemeColor = THEME_COLOR_FIELDS.some((f) => settings[f.setting]);

  const setAccent = (hex: string) => {
    onUpdate('accentColor', hex);
    applyAccentColor(hex);
  };

  const applyPreset = (preset: ThemePreset) => {
    onUpdate('themePreset', preset.id);
    setAccent(preset.variables.accent || DEFAULT_ACCENT);
    for (const field of THEME_COLOR_FIELDS) onUpdate(field.setting, preset.variables[field.preset]);
    applyThemeVariables(THEME_COLOR_FIELDS.map((f) => [f.cssVar, preset.variables[f.preset]]));
  };

  const setThemeColor = (field: (typeof THEME_COLOR_FIELDS)[number], hex: string) => {
    onUpdate(field.setting, hex);
    onUpdate('themePreset', 'custom');
    applyThemeVariables([[field.cssVar, hex]]);
  };

  return (
    <div className="space-y-5">
      <SettingRow label="Theme Preset" description="Quick-apply a complete color scheme" stacked>
        <div className="flex items-center gap-2 flex-wrap">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => applyPreset(preset)}
              className={`flex flex-col items-center gap-1 px-2 py-1.5 rounded-lg border transition-all hover:scale-105 ${
                settings.themePreset === preset.id
                  ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                  : 'border-input-light dark:border-input-dark hover:border-gray-300 dark:hover:border-slate-500'
              }`}
              title={preset.name}
            >
              <div className="flex gap-0.5">
                {preset.swatches.map((color, i) => (
                  <div
                    key={i}
                    className="w-3.5 h-3.5 rounded-sm"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <span className="text-[10px] text-theme-muted">{preset.name}</span>
            </button>
          ))}
        </div>
      </SettingRow>

      {DIVIDER}

      <SettingRow
        label="Accent Color"
        description="Primary color used for buttons, highlights, and active states"
        stacked
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            {ACCENT_PRESETS.map((preset) => (
              <button
                key={preset.hex}
                onClick={() => setAccent(preset.hex)}
                className={`w-8 h-8 rounded-lg border-2 transition-all hover:scale-110 ${
                  currentAccent === preset.hex
                    ? 'border-white dark:border-slate-200 ring-2 ring-offset-1 ring-offset-white dark:ring-offset-slate-800 scale-110'
                    : 'border-transparent'
                }`}
                style={{
                  backgroundColor: preset.hex,
                  boxShadow: currentAccent === preset.hex ? `0 0 0 2px ${preset.hex}` : undefined,
                }}
                title={preset.label}
              />
            ))}
          </div>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={currentAccent}
              onChange={(e) => setAccent(e.target.value)}
              className="w-8 h-8 rounded cursor-pointer border border-input-light dark:border-input-dark"
              title="Pick custom color"
            />
            <input
              type="text"
              value={currentAccent}
              onChange={(e) => {
                if (HEX_COLOR_PATTERN.test(e.target.value)) setAccent(e.target.value);
              }}
              placeholder={DEFAULT_ACCENT}
              className={`w-28 font-mono ${INPUT_CLASS}`}
            />
            {currentAccent !== DEFAULT_ACCENT && (
              <button
                onClick={() => setAccent(DEFAULT_ACCENT)}
                className={`px-3 py-1.5 text-xs ${SECONDARY_ACTION_CLASS}`}
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </SettingRow>

      {DIVIDER}

      <div>
        <button
          onClick={() => setShowThemeColors(!showThemeColors)}
          className="flex items-center gap-2 text-sm font-medium text-theme-text hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
        >
          <span
            className={`material-icons-round text-base transition-transform ${showThemeColors ? 'rotate-90' : ''}`}
          >
            chevron_right
          </span>
          Customize Colors
          {hasAnyThemeColor && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/20 text-primary">
              customized
            </span>
          )}
        </button>
        {showThemeColors && (
          <div className="mt-3 ml-6 space-y-2.5">
            {THEME_COLOR_FIELDS.map((field) => (
              <ThemeColorRow
                key={field.setting}
                label={field.label}
                value={settings[field.setting]}
                onChange={(hex) => setThemeColor(field, hex)}
              />
            ))}
            {hasAnyThemeColor && (
              <button
                onClick={() => applyPreset(THEME_PRESETS[0])}
                className={`mt-1 px-3 py-1 text-xs ${SECONDARY_ACTION_CLASS}`}
              >
                Reset All Colors
              </button>
            )}
          </div>
        )}
      </div>

      {DIVIDER}

      <FontRows
        label="UI Font"
        description="Font for menus, labels, and panels"
        customLabel="Custom UI Font"
        customDescription="Type a font name installed on your system"
        customPlaceholder="e.g. Comic Sans MS"
        options={UI_FONTS}
        value={settings.uiFont}
        onChange={(font) => {
          onUpdate('uiFont', font);
          applyUiFont(font);
        }}
      />

      <FontRows
        label="Editor Font"
        description="Font for the script editor"
        customLabel="Custom Editor Font"
        customDescription="Type a monospace font name installed on your system"
        customPlaceholder="e.g. Hack, Iosevka"
        options={EDITOR_FONTS}
        value={settings.editorFontFamily}
        onChange={(font) => onUpdate('editorFontFamily', font)}
      />

      {DIVIDER}

      <SettingRow label="Window Opacity" description="Make the window semi-transparent">
        <div className="flex items-center gap-3 w-48">
          <input
            type="range"
            min={70}
            max={100}
            value={settings.windowOpacity}
            onChange={(e) => {
              const opacity = parseInt(e.target.value, 10);
              onUpdate('windowOpacity', opacity);
              applyWindowOpacity(opacity);
            }}
            className="flex-1 h-1.5 rounded-lg appearance-none bg-gray-200 dark:bg-slate-600 cursor-pointer accent-primary"
          />
          <span className="text-xs text-theme-muted w-8 text-right">{settings.windowOpacity}%</span>
        </div>
      </SettingRow>

      {DIVIDER}

      <CustomCssSection
        enabled={settings.customCssEnabled}
        onEnabledChange={(enabled) => onUpdate('customCssEnabled', enabled)}
      />
    </div>
  );
};
