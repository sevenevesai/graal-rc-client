import React, { useState } from 'react';
import { EventBadge } from './EventBadge';
import type { HookEntry } from './hook-entries';
import { EXAMPLE_CATEGORIES, type HookExample } from './hook-examples';
import { IS_WINDOWS } from './hook-variables';

interface ExamplesLibraryProps {
  entries: readonly HookEntry[];
  onUse: (example: HookExample, command: string) => void;
}

export const ExamplesLibrary: React.FC<ExamplesLibraryProps> = ({ entries, onUse }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div
      className="border border-theme-border rounded-lg overflow-hidden"
      data-tutorial="automation-examples"
    >
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full bg-surface-light dark:bg-surface-dark px-4 py-3 flex items-center justify-between hover:bg-hover-light dark:hover:bg-hover-dark transition-colors"
      >
        <h2 className="font-medium text-theme-text">Examples Library</h2>
        <span className="material-icons-round text-slate-400 text-sm">
          {isOpen ? 'expand_less' : 'expand_more'}
        </span>
      </button>

      {isOpen && (
        <div className="p-4 space-y-4">
          {EXAMPLE_CATEGORIES.map(({ label, icon, examples }) => (
            <div key={label}>
              <div className="flex items-center gap-1.5 mb-2">
                <span className="material-icons-round text-sm text-slate-400">{icon}</span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {label}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {examples.map((example) => {
                  const command = IS_WINDOWS ? example.command.windows : example.command.unix;
                  return (
                    <ExampleCard
                      key={example.id}
                      example={example}
                      command={command}
                      isAdded={entries.some(
                        (entry) => entry.event === example.event && entry.command === command,
                      )}
                      onUse={() => onUse(example, command)}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface ExampleCardProps {
  example: HookExample;
  command: string;
  isAdded: boolean;
  onUse: () => void;
}

const ExampleCard: React.FC<ExampleCardProps> = ({ example, command, isAdded, onUse }) => (
  <div className="p-3 border border-theme-border rounded-lg hover:border-indigo-300 dark:hover:border-indigo-600 transition-colors bg-background-light dark:bg-background-dark">
    <div className="flex items-start justify-between gap-2 mb-1.5">
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="material-icons-round text-sm text-slate-400">{example.icon}</span>
        <span className="text-sm font-medium text-theme-text truncate">{example.title}</span>
      </div>
      <EventBadge event={example.event} isSmall />
    </div>
    <p className="text-xs text-slate-500 mb-2">{example.description}</p>
    <code
      className="block text-[11px] font-mono text-theme-muted bg-surface-light dark:bg-surface-dark rounded px-2 py-1.5 truncate mb-2"
      title={command}
    >
      {command}
    </code>
    {example.note && (
      <p className="text-[11px] text-warning mb-2 flex items-start gap-1">
        <span
          className="material-icons-round shrink-0"
          style={{ fontSize: '12px', marginTop: '1px' }}
        >
          info
        </span>
        {example.note}
      </p>
    )}
    <button
      onClick={onUse}
      disabled={isAdded}
      className={`w-full px-2 py-1 text-xs font-medium rounded transition-colors flex items-center justify-center gap-1 border ${
        isAdded
          ? 'bg-success/10 text-success border-success/30 cursor-default'
          : 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/40'
      }`}
    >
      <span className="material-icons-round" style={{ fontSize: '14px' }}>
        {isAdded ? 'check' : 'add'}
      </span>
      {isAdded ? 'Added' : 'Use This'}
    </button>
  </div>
);
