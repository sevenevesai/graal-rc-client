import type { ReactNode } from 'react';
import { Icon } from './Icon';

interface ModalFrameProps {
  icon: string;
  iconClassName?: string;
  title: string;
  subtitle?: string;
  /** Size classes, such as `w-[420px] max-h-[70vh]`. */
  size: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/** A dialog over the whole window. Pressing the backdrop closes it. */
export function ModalFrame(props: ModalFrameProps) {
  const { icon, iconClassName = 'text-teal-400', title, subtitle, size, onClose } = props;
  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`bg-slate-900 border border-slate-700 rounded-lg shadow-2xl flex flex-col ${size}`}
      >
        <div className="px-4 py-3 border-b border-slate-800 flex items-center gap-2">
          <Icon name={icon} className={iconClassName} />
          <span className="font-medium text-sm">{title}</span>
          <span className="text-slate-500 text-xs flex-1 truncate">{subtitle}</span>
          <button onClick={onClose} className="text-slate-400 hover:text-white" title="Close">
            ✕
          </button>
        </div>
        {props.children}
        {props.footer && (
          <div className="px-4 py-3 border-t border-slate-800 flex items-center gap-2">
            {props.footer}
          </div>
        )}
      </div>
    </div>
  );
}

const BUTTON_STYLES = {
  primary: 'bg-emerald-600 hover:bg-emerald-500 text-white',
  secondary: 'border border-slate-700 text-slate-300 hover:bg-slate-800',
  danger: 'border border-red-700/60 text-red-300 hover:bg-red-900/30',
} as const;

interface ModalButtonProps {
  style: keyof typeof BUTTON_STYLES;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}

export function ModalButton({ style, onClick, disabled, children }: ModalButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`px-3 h-8 flex items-center gap-1 rounded-md text-sm disabled:opacity-40 ${BUTTON_STYLES[style]}`}
    >
      {children}
    </button>
  );
}
