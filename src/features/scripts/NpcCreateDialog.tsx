import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { ModalBackdrop } from '../../components/ModalBackdrop';
import {
  CUSTOM_TYPE,
  EMPTY_NPC_FORM,
  NPC_TYPES,
  toNewNpc,
  type NewNpc,
  type NpcForm,
} from './new-npc';

interface NpcCreateDialogProps {
  /** Id the automatic choice would use, for display. */
  nextId: number;
  onConfirm: (npc: NewNpc) => void;
  onCancel: () => void;
}

const INPUT_CLASS =
  'px-4 py-2 bg-inset-light dark:bg-inset-dark border border-input-light dark:border-input-dark rounded-lg text-theme-text focus:outline-none focus:ring-2 focus:ring-primary/50';

/** Mount it to open it: every opening starts from an empty form. */
export function NpcCreateDialog({ nextId, onConfirm, onCancel }: NpcCreateDialogProps) {
  const [form, setForm] = useState<NpcForm>(EMPTY_NPC_FORM);
  const update = (change: Partial<NpcForm>) => setForm((prev) => ({ ...prev, ...change }));
  const canCreate = form.name.trim() !== '';

  const confirm = () => {
    if (canCreate) onConfirm(toNewNpc(form));
  };

  const handleNameKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && canCreate) {
      e.preventDefault();
      confirm();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  };

  return (
    <ModalBackdrop onBackdropClick={onCancel}>
      <div className="bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl p-6 w-full max-w-lg mx-4">
        <h3 className="text-lg font-semibold text-theme-text mb-4">Create New NPC</h3>

        <div className="space-y-4">
          <Field label="NPC Name *">
            <input
              type="text"
              autoFocus
              value={form.name}
              onChange={(e) => update({ name: e.target.value })}
              onKeyDown={handleNameKeyDown}
              placeholder="e.g., my_npc"
              className={`w-full ${INPUT_CLASS}`}
            />
          </Field>
          <IdField form={form} nextId={nextId} onChange={update} />
          <TypeField form={form} onChange={update} />
          <Field label="Scripter">
            <input
              type="text"
              value={form.scripter}
              onChange={(e) => update({ scripter: e.target.value })}
              placeholder="Account name (optional)"
              className={`w-full ${INPUT_CLASS}`}
            />
          </Field>
          <Field label="Level">
            <input
              type="text"
              value={form.level}
              onChange={(e) => update({ level: e.target.value })}
              placeholder={`e.g., ${EMPTY_NPC_FORM.level}`}
              className={`w-full ${INPUT_CLASS}`}
            />
          </Field>
          <Field label="Position (X, Y)">
            <div className="flex gap-3">
              {(['x', 'y'] as const).map((axis) => (
                <input
                  key={axis}
                  type="number"
                  value={form[axis]}
                  onChange={(e) => update({ [axis]: e.target.value })}
                  step="0.5"
                  placeholder={axis.toUpperCase()}
                  className={`flex-1 min-w-0 ${INPUT_CLASS}`}
                />
              ))}
            </div>
          </Field>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-theme-muted hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={confirm}
            disabled={!canCreate}
            className="px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Create NPC
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-theme-text mb-1">{label}</label>
      {children}
    </div>
  );
}

interface FormSectionProps {
  form: NpcForm;
  onChange: (change: Partial<NpcForm>) => void;
}

function IdField({ form, nextId, onChange }: FormSectionProps & { nextId: number }) {
  return (
    <Field label="ID">
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-theme-muted">
          <input
            type="radio"
            checked={form.useAutoId}
            onChange={() => onChange({ useAutoId: true })}
            className="text-primary"
          />
          Auto ({nextId})
        </label>
        <label className="flex items-center gap-2 text-sm text-theme-muted">
          <input
            type="radio"
            checked={!form.useAutoId}
            onChange={() => onChange({ useAutoId: false })}
            className="text-primary"
          />
          Manual:
        </label>
        <input
          type="number"
          value={form.manualId}
          onChange={(e) => onChange({ manualId: e.target.value })}
          disabled={form.useAutoId}
          placeholder="ID"
          className={`w-28 ${INPUT_CLASS} disabled:opacity-50`}
        />
      </div>
    </Field>
  );
}

function TypeField({ form, onChange }: FormSectionProps) {
  return (
    <Field label="Type">
      <div className="flex gap-2">
        <select
          value={form.type}
          onChange={(e) => onChange({ type: e.target.value })}
          className={`flex-1 ${INPUT_CLASS}`}
        >
          {NPC_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
          <option value={CUSTOM_TYPE}>Custom...</option>
        </select>
        {form.type === CUSTOM_TYPE && (
          <input
            type="text"
            value={form.customType}
            onChange={(e) => onChange({ customType: e.target.value })}
            placeholder="Custom type"
            className={`flex-1 ${INPUT_CLASS}`}
          />
        )}
      </div>
    </Field>
  );
}
