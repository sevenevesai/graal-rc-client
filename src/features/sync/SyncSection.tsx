import React from 'react';

interface SyncSectionProps {
  title: string;
  icon: string;
  iconClass: string;
  isActive: boolean;
  /** Header buttons. */
  actions: React.ReactNode;
  tutorialId?: string;
  children: React.ReactNode;
}

export const SyncSection: React.FC<SyncSectionProps> = ({
  title,
  icon,
  iconClass,
  isActive,
  actions,
  tutorialId,
  children,
}) => (
  <div className="border border-theme-border rounded-lg overflow-hidden" data-tutorial={tutorialId}>
    <div className="bg-surface-light dark:bg-surface-dark px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className={`material-icons-round text-lg ${iconClass}`}>{icon}</span>
        <h2 className="font-medium text-theme-text">{title}</h2>
        {isActive && <ActiveBadge />}
      </div>
      <div className="flex items-center gap-2">{actions}</div>
    </div>
    <div className="p-4 space-y-3">{children}</div>
  </div>
);

export const ActiveBadge: React.FC = () => (
  <span className="px-2 py-0.5 text-xs bg-success/20 text-success rounded">Active</span>
);

interface SectionButtonProps {
  icon: string;
  title: string;
  onClick: () => void;
  disabled?: boolean;
  isSpinning?: boolean;
  isDanger?: boolean;
}

export const SectionButton: React.FC<SectionButtonProps> = ({
  icon,
  title,
  onClick,
  disabled = false,
  isSpinning = false,
  isDanger = false,
}) => (
  <button
    onClick={onClick}
    disabled={disabled}
    title={title}
    className={`p-1.5 text-slate-500 hover:bg-hover-light dark:hover:bg-hover-dark rounded disabled:opacity-50 ${
      isDanger ? 'hover:text-danger' : 'hover:text-slate-700 dark:hover:text-slate-300'
    }`}
  >
    <span className={`material-icons-round text-sm ${isSpinning ? 'animate-spin' : ''}`}>
      {icon}
    </span>
  </button>
);

interface SetupPromptProps {
  icon: string;
  text: string;
  buttonText: string;
  buttonClass: string;
  onSetUp: () => void;
  tutorialId?: string;
}

/** Shown in a section until the user has set it up. */
export const SetupPrompt: React.FC<SetupPromptProps> = ({
  icon,
  text,
  buttonText,
  buttonClass,
  onSetUp,
  tutorialId,
}) => (
  <div className="text-center py-6">
    <span className="material-icons-round text-4xl text-slate-300 dark:text-slate-600 mb-2">
      {icon}
    </span>
    <p className="text-slate-500 mb-4">{text}</p>
    <button
      onClick={onSetUp}
      className={`px-4 py-2 text-white rounded-lg text-sm font-medium ${buttonClass}`}
      data-tutorial={tutorialId}
    >
      {buttonText}
    </button>
  </div>
);

export interface Stat {
  label: string;
  value: string | number;
  valueClass?: string;
}

export const StatGrid: React.FC<{ stats: Stat[] }> = ({ stats }) => (
  <div className="grid grid-cols-3 gap-3 text-sm">
    {stats.map(({ label, value, valueClass = 'text-theme-text' }) => (
      <div key={label}>
        <span className="text-slate-500">{label}</span>
        <p className={`font-medium ${valueClass}`}>{value}</p>
      </div>
    ))}
  </div>
);
