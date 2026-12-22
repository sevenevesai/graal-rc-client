import type { ReactNode } from 'react';

export function DialogBody({ children }: { children: ReactNode }) {
  return <div className="flex-1 overflow-y-auto p-6">{children}</div>;
}

export function DialogFooter({ note, children }: { note?: string; children: ReactNode }) {
  return (
    <div className="px-6 py-4 border-t border-theme-border flex justify-between">
      <div className="text-sm text-theme-muted">{note}</div>
      <div className="flex gap-3">{children}</div>
    </div>
  );
}

export function DialogButton(props: {
  label: string;
  isPrimary?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  const style = props.isPrimary
    ? 'bg-primary text-white hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed'
    : 'text-theme-muted hover:bg-hover-light dark:hover:bg-hover-dark';
  return (
    <button
      onClick={props.onClick}
      disabled={props.disabled}
      className={`px-4 py-2 text-sm rounded-lg transition-colors ${style}`}
    >
      {props.label}
    </button>
  );
}

export function PhaseMessage(props: { icon: ReactNode; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <div className="mb-4">{props.icon}</div>
      <p className="text-theme-muted mb-2">{props.text}</p>
      {props.children}
    </div>
  );
}

export function LargeSpinner() {
  return (
    <div className="animate-spin w-12 h-12 border-4 border-primary border-t-transparent rounded-full" />
  );
}

const NOTICE_TONES = {
  warning: { icon: 'warning', box: 'bg-warning/10 border-warning/30', text: 'text-warning' },
  danger: { icon: 'block', box: 'bg-danger/10 border-danger/30', text: 'text-danger' },
  info: { icon: 'info', box: 'bg-info/10 border-info/30', text: 'text-info' },
} as const;
type NoticeTone = keyof typeof NOTICE_TONES;

export function Notice(props: { tone: NoticeTone; title: string; children: ReactNode }) {
  const { icon, box, text } = NOTICE_TONES[props.tone];
  return (
    <div className={`border rounded-lg p-4 flex items-start gap-3 ${box} ${text}`}>
      <span className="material-icons-round text-xl flex-shrink-0">{icon}</span>
      <div className="flex-1">
        <h4 className="font-medium mb-1">{props.title}</h4>
        <div className="text-sm">{props.children}</div>
      </div>
    </div>
  );
}

const PREVIEW_LINES = 5;

/** The first few lines of a list that can run to thousands. */
export function ShortList({ lines, noun }: { lines: readonly string[]; noun: string }) {
  const hidden = lines.length - PREVIEW_LINES;
  return (
    <ul className="space-y-1">
      {lines.slice(0, PREVIEW_LINES).map((line, index) => (
        <li key={index}>{line}</li>
      ))}
      {hidden > 0 && (
        <li>
          ...and {hidden} more {noun}
        </li>
      )}
    </ul>
  );
}

export function OverwriteToggle(props: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-3 cursor-pointer">
      <input
        type="checkbox"
        checked={props.checked}
        onChange={(event) => props.onChange(event.target.checked)}
        className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
      />
      <span className="text-sm text-theme-text">{props.label}</span>
    </label>
  );
}

/** A bordered list whose header selects or deselects everything in it. */
export function SelectableList(props: {
  title: string;
  summary: string;
  isAllSelected: boolean;
  onToggleAll: () => void;
  children: ReactNode;
}) {
  return (
    <div className="border border-input-light dark:border-input-dark rounded-lg overflow-hidden">
      <label className="flex items-center justify-between px-4 py-2 bg-inset-light dark:bg-inset-dark cursor-pointer">
        <span className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={props.isAllSelected}
            onChange={props.onToggleAll}
            className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
          />
          <span className="font-medium text-theme-text">{props.title}</span>
        </span>
        <span className="text-sm text-theme-muted">{props.summary}</span>
      </label>
      {props.children}
    </div>
  );
}
