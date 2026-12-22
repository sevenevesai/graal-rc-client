import { useState } from 'react';
import { ModalBackdrop } from '../../components/ModalBackdrop';
import { RULE_TYPES, withFileType, type RuleType } from './folder-config';
import { RULE_TYPE_STYLES } from './rule-type-styles';

interface AddRuleDialogProps {
  initialPattern: string;
  autoAddFile: boolean;
  onAdd: (types: RuleType[], pattern: string) => void;
  onCancel: () => void;
}

export function AddRuleDialog({
  initialPattern,
  autoAddFile,
  onAdd,
  onCancel,
}: AddRuleDialogProps) {
  const [input, setInput] = useState(initialPattern);
  const [selectedTypes, setSelectedTypes] = useState<readonly RuleType[]>(['file']);

  const pattern = input.trim();
  const types = autoAddFile ? withFileType(selectedTypes, pattern) : [...selectedTypes];
  const canAdd = pattern !== '' && types.length > 0;

  const toggleType = (type: RuleType) =>
    setSelectedTypes((prev) =>
      prev.includes(type) ? prev.filter((other) => other !== type) : [...prev, type],
    );

  return (
    <ModalBackdrop onBackdropClick={onCancel}>
      <div className="w-[500px] bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl p-5">
        <h3 className="font-semibold text-theme-text mb-4 flex items-center gap-2">
          <span className="material-icons-round text-primary">add_circle</span>
          Add New Rule
        </h3>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-theme-text mb-1.5">Pattern</label>
            <input
              type="text"
              placeholder="e.g., images/hats/*.png"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="w-full px-3 py-2 bg-inset-light dark:bg-inset-dark border border-input-light dark:border-input-dark rounded-lg text-sm text-theme-text font-mono focus:outline-none focus:ring-2 focus:ring-primary"
              autoFocus
            />
            <p className="text-xs text-gray-500 dark:text-slate-500 mt-1">
              Full path with pattern. Use * for wildcards.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-theme-text mb-1.5">Access Types</label>
            <div className="flex gap-2">
              {RULE_TYPES.map((type) => (
                <TypeToggle
                  key={type}
                  type={type}
                  isSelected={selectedTypes.includes(type)}
                  onToggle={() => toggleType(type)}
                />
              ))}
            </div>
          </div>

          {types.length > selectedTypes.length && (
            <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-3 py-2 rounded-lg">
              <span className="material-icons-round text-sm">info</span>
              <span>File access will be auto-added for this level pattern</span>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-theme-muted hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onAdd(types, pattern)}
            disabled={!canAdd}
            className="px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Add Rule
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}

interface TypeToggleProps {
  type: RuleType;
  isSelected: boolean;
  onToggle: () => void;
}

function TypeToggle({ type, isSelected, onToggle }: TypeToggleProps) {
  const { text, background } = RULE_TYPE_STYLES[type];
  return (
    <label
      className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg cursor-pointer border transition-colors ${
        isSelected
          ? `${background} border-current ${text}`
          : 'bg-inset-light dark:bg-inset-dark border-input-light dark:border-input-dark'
      }`}
    >
      <input type="checkbox" checked={isSelected} onChange={onToggle} className="sr-only" />
      <span className={`text-sm font-medium ${isSelected ? text : 'text-theme-muted'}`}>
        {type}
      </span>
    </label>
  );
}
