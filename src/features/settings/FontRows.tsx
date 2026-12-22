import React from 'react';
import type { FontOption } from './appearance-options';
import { INPUT_CLASS, SettingRow } from './SettingsControls';

const CUSTOM_OPTION = '__custom';

/** A preset dropdown plus a free-text field for any installed font. */
export const FontRows: React.FC<{
  label: string;
  description: string;
  customLabel: string;
  customDescription: string;
  customPlaceholder: string;
  options: readonly FontOption[];
  value: string;
  onChange: (fontFamily: string) => void;
}> = ({
  label,
  description,
  customLabel,
  customDescription,
  customPlaceholder,
  options,
  value,
  onChange,
}) => {
  const isPreset = options.some((f) => f.id === value);
  return (
    <>
      <SettingRow label={label} description={description}>
        <select
          value={isPreset ? value : CUSTOM_OPTION}
          onChange={(e) => {
            if (e.target.value !== CUSTOM_OPTION) onChange(e.target.value);
          }}
          className={`w-48 ${INPUT_CLASS}`}
          style={{ fontFamily: value || undefined }}
        >
          {options.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
          {value && !isPreset && <option value={CUSTOM_OPTION}>Custom: {value}</option>}
        </select>
      </SettingRow>

      <SettingRow label={customLabel} description={customDescription}>
        <input
          type="text"
          value={isPreset ? '' : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={customPlaceholder}
          className={`w-48 ${INPUT_CLASS}`}
        />
      </SettingRow>
    </>
  );
};
