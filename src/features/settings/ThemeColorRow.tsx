import React from 'react';
import { HEX_COLOR_PATTERN } from './appearance-options';

export const ThemeColorRow: React.FC<{
  label: string;
  value: string;
  onChange: (hex: string) => void;
}> = ({ label, value, onChange }) => (
  <div className="flex items-center justify-between">
    <span className="text-xs text-theme-muted">{label}</span>
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={value || '#000000'}
        onChange={(e) => onChange(e.target.value)}
        className="w-6 h-6 rounded cursor-pointer border border-input-light dark:border-input-dark"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => {
          if (HEX_COLOR_PATTERN.test(e.target.value)) onChange(e.target.value);
        }}
        placeholder="default"
        className="w-20 px-2 py-1 text-xs font-mono bg-inset-light dark:bg-inset-dark border border-input-light dark:border-input-dark rounded text-theme-text placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-primary/50"
      />
      {value && (
        <button
          onClick={() => onChange('')}
          className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          title="Reset to default"
        >
          <span className="material-icons-round text-sm">close</span>
        </button>
      )}
    </div>
  </div>
);
