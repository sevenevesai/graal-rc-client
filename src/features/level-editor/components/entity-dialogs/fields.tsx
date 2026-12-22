import type { ReactNode } from 'react';
import { Icon } from '../Icon';
import { ModalButton, ModalFrame } from '../ModalFrame';

/** What every entity dialog receives. The entity is not changed until the dialog is saved. */
export interface EntityFormProps<T> {
  entity: T;
  onSave: (entity: T) => void;
  onDelete: () => void;
  onCancel: () => void;
}

interface EntityDialogFrameProps {
  title: string;
  size?: string;
  onSave: () => void;
  onDelete: () => void;
  onCancel: () => void;
  children: ReactNode;
}

export function EntityDialogFrame(props: EntityDialogFrameProps) {
  const { title, size = 'w-[440px]', onSave, onDelete, onCancel, children } = props;
  return (
    <ModalFrame
      icon="edit"
      title={title}
      size={size}
      onClose={onCancel}
      footer={
        <>
          <ModalButton style="danger" onClick={onDelete}>
            <Icon name="delete" /> Delete
          </ModalButton>
          <div className="flex-1" />
          <ModalButton style="secondary" onClick={onCancel}>
            Cancel
          </ModalButton>
          <ModalButton style="primary" onClick={onSave}>
            Save
          </ModalButton>
        </>
      }
    >
      <div className="flex-1 min-h-0 overflow-auto">{children}</div>
    </ModalFrame>
  );
}

export const inputClassName =
  'w-full px-2 py-1.5 bg-slate-800 border border-slate-700 rounded text-slate-100 text-sm focus:outline-none focus:border-emerald-500';

interface FieldProps {
  label: string;
  hint?: string;
  children: ReactNode;
}

export function Field({ label, hint, children }: FieldProps) {
  return (
    <label className="block">
      <div className="text-slate-400 text-xs mb-1 flex items-center gap-2">
        <span>{label}</span>
        {hint && <span className="text-slate-600">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

interface TextFieldProps {
  label: string;
  hint?: string;
  value: string;
  placeholder?: string;
  autoFocus?: boolean;
  onChange: (value: string) => void;
}

export function TextField({ label, hint, onChange, ...input }: TextFieldProps) {
  return (
    <Field label={label} hint={hint}>
      <input
        {...input}
        className={inputClassName}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

/** Whole number typed into a field. Anything unreadable counts as 0. */
export function parseWholeNumber(text: string, min = 0): number {
  return Math.max(min, Math.floor(Number(text) || 0));
}
