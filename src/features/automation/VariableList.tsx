import React, { useState } from 'react';
import type { HookEventName } from '../../../shared/automation';
import { HOOK_EVENT_INFO } from './hook-events';
import { BASE_VARIABLES, EVENT_VARIABLES, IS_WINDOWS, type HookVariable } from './hook-variables';

interface VariableListProps {
  event: HookEventName;
  onInsert: (name: string) => void;
}

/** The environment variables a hook for `event` can use. */
export const VariableList: React.FC<VariableListProps> = ({ event, onInsert }) => {
  const [isOpen, setIsOpen] = useState(false);
  const eventVariables = EVENT_VARIABLES[event];

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-500 dark:hover:text-slate-300 transition-colors"
      >
        <span className="material-icons-round" style={{ fontSize: '14px' }}>
          {isOpen ? 'expand_less' : 'data_object'}
        </span>
        <span>{isOpen ? 'Hide variables' : 'Available variables'}</span>
        <span className="text-slate-300 dark:text-slate-600">— click to insert into command</span>
      </button>
      {isOpen && (
        <div className="mt-2 space-y-2">
          <VariableGroup title="Always available" variables={BASE_VARIABLES} onInsert={onInsert} />
          {eventVariables ? (
            <VariableGroup
              title={HOOK_EVENT_INFO[event].label}
              variables={eventVariables}
              onInsert={onInsert}
            />
          ) : (
            <p className="text-[11px] text-slate-400 italic">
              No extra variables for this event — only the base three above.
            </p>
          )}
          {IS_WINDOWS && (
            <p className="text-[11px] text-slate-400">
              Quotes and symbols such as &amp; | &lt; &gt; % in these values are replaced, so that
              text written by others cannot run commands.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

interface VariableGroupProps {
  title: string;
  variables: readonly HookVariable[];
  onInsert: (name: string) => void;
}

const VariableGroup: React.FC<VariableGroupProps> = ({ title, variables, onInsert }) => (
  <div>
    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
      {title}
    </span>
    <div className="flex flex-wrap gap-1 mt-1">
      {variables.map(({ name, description }) => (
        <button
          key={name}
          type="button"
          onClick={() => onInsert(name)}
          className="px-1.5 py-0.5 text-[11px] font-mono rounded bg-inset-light dark:bg-inset-dark text-indigo-500 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 border border-transparent hover:border-indigo-300 dark:hover:border-indigo-600 transition-colors cursor-pointer"
          title={description}
        >
          {name}
        </button>
      ))}
    </div>
  </div>
);
