import React from 'react';

/** Shared look of text inputs and selects across the settings tabs. */
export const INPUT_CLASS =
  'px-3 py-1.5 text-sm bg-inset-light dark:bg-inset-dark border border-input-light dark:border-input-dark rounded-lg text-theme-text placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/50';

export const SECONDARY_BUTTON_CLASS =
  'bg-inset-light dark:bg-inset-dark hover:bg-hover-light dark:hover:bg-hover-dark border border-input-light dark:border-input-dark rounded-lg text-theme-text transition-colors';

export const SettingRow: React.FC<{
  label: string;
  description?: string;
  /** Puts the control under the label instead of beside it. */
  stacked?: boolean;
  children: React.ReactNode;
  dataTutorial?: string;
}> = ({ label, description, stacked, children, dataTutorial }) => (
  <div
    className={stacked ? 'space-y-2' : 'flex items-center justify-between gap-4'}
    data-tutorial={dataTutorial}
  >
    <div className={stacked ? '' : 'flex-1'}>
      <div className="text-sm font-medium text-theme-text">{label}</div>
      {description && <div className="text-xs text-theme-muted mt-0.5">{description}</div>}
    </div>
    {stacked ? <div className="mt-2">{children}</div> : children}
  </div>
);

export const Toggle: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}> = ({ checked, onChange, disabled }) => (
  <button
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`relative w-11 h-6 rounded-full transition-colors disabled:opacity-50 ${
      checked ? 'bg-primary' : 'bg-gray-300 dark:bg-slate-600'
    }`}
  >
    <span
      className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
        checked ? 'translate-x-5' : 'translate-x-0'
      }`}
    />
  </button>
);

const STEP_BUTTON_CLASS =
  'w-7 h-7 flex items-center justify-center rounded bg-inset-light dark:bg-inset-dark hover:bg-hover-light dark:hover:bg-hover-dark text-gray-600 dark:text-gray-300 transition-colors';

export const NumberInput: React.FC<{
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  suffix?: string;
}> = ({ value, onChange, min = 1, max = 100, suffix }) => (
  <div className="flex items-center gap-2">
    <button onClick={() => onChange(Math.max(min, value - 1))} className={STEP_BUTTON_CLASS}>
      <span className="material-icons-round text-sm">remove</span>
    </button>
    <input
      type="number"
      value={value}
      onChange={(e) => {
        const parsed = parseInt(e.target.value, 10);
        if (!isNaN(parsed)) onChange(Math.min(max, Math.max(min, parsed)));
      }}
      min={min}
      max={max}
      className="w-14 px-2 py-1 text-sm text-center bg-inset-light dark:bg-inset-dark border border-input-light dark:border-input-dark rounded text-theme-text focus:outline-none focus:ring-2 focus:ring-primary/50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
    />
    <button onClick={() => onChange(Math.min(max, value + 1))} className={STEP_BUTTON_CLASS}>
      <span className="material-icons-round text-sm">add</span>
    </button>
    {suffix && <span className="text-xs text-theme-muted min-w-[40px]">{suffix}</span>}
  </div>
);

export const PathPicker: React.FC<{
  value: string;
  placeholder?: string;
  onBrowse: () => void;
  onClear: () => void;
}> = ({ value, placeholder, onBrowse, onClear }) => (
  <div className="flex items-center gap-2">
    <div className="flex-1 relative">
      <input
        type="text"
        value={value}
        readOnly
        placeholder={placeholder}
        className="w-full px-3 py-1.5 pr-8 text-sm bg-inset-light dark:bg-inset-dark border border-input-light dark:border-input-dark rounded-lg text-theme-text placeholder-gray-400 focus:outline-none cursor-default"
      />
      {value && (
        <button
          onClick={onClear}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
        >
          <span className="material-icons-round text-sm">close</span>
        </button>
      )}
    </div>
    <button
      onClick={onBrowse}
      className={`px-3 py-1.5 text-sm flex items-center gap-1.5 ${SECONDARY_BUTTON_CLASS}`}
    >
      <span className="material-icons-round text-sm">folder_open</span>
      Browse
    </button>
  </div>
);

export const LoadingIndicator: React.FC = () => (
  <div className="flex items-center justify-center py-12 text-sm text-theme-muted">
    <span className="material-icons-round text-sm animate-spin mr-2">refresh</span>
    Loading...
  </div>
);
