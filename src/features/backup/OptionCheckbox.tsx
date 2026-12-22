interface OptionCheckboxProps {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

export function OptionCheckbox({ label, checked, disabled, onChange }: OptionCheckboxProps) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="w-4 h-4 rounded text-primary"
      />
      <span>{label}</span>
    </label>
  );
}
