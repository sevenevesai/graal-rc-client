import React, { useState } from 'react';
import { AddHookForm } from './AddHookForm';
import { AutomationHeader, AutomationTitle } from './AutomationHeader';
import { ExamplesLibrary } from './ExamplesLibrary';
import { createEntry, type HookEntry } from './hook-entries';
import type { HookExample } from './hook-examples';
import { HookErrorBanner } from './HookErrorBanner';
import { HookRow } from './HookRow';
import { useAutomationConfig } from './use-automation-config';
import { useAutomationStatus } from './use-automation-status';

export const AutomationPanel: React.FC<{ serverName: string }> = ({ serverName }) => {
  const config = useAutomationConfig(serverName);
  const status = useAutomationStatus();
  const [editingId, setEditingId] = useState<number | null>(null);
  const { entries, setEntries } = config;

  if (config.phase === 'loading') {
    return (
      <div className="h-full flex items-center justify-center text-slate-400">
        <span className="material-icons-round animate-spin mr-2">sync</span>
        Loading...
      </div>
    );
  }
  if (config.phase === 'no-workspace') return <NoWorkspace />;

  const addEntry = (entry: HookEntry) => {
    const next = [...entries, entry];
    setEntries(next);
    return next;
  };

  const applyExample = (example: HookExample, command: string) => {
    const entry = createEntry(example.event, command);
    const next = addEntry(entry);
    // An example with a note does not work until the user has changed it.
    if (example.note) setEditingId(entry.id);
    else void config.save(next);
  };

  const updateCommand = (id: number, command: string) => {
    setEntries(entries.map((entry) => (entry.id === id ? { ...entry, command } : entry)));
    setEditingId(null);
  };

  return (
    <div data-panel="automation" className="h-full overflow-auto p-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <AutomationHeader
          hasChanges={config.hasChanges}
          isSaving={config.isSaving}
          onSave={() => void config.save()}
          onFileChanged={config.reload}
        />

        <div
          className="border border-theme-border rounded-lg overflow-hidden"
          data-tutorial="automation-hooks"
        >
          <div className="bg-surface-light dark:bg-surface-dark px-4 py-3 flex items-center gap-2">
            <span className="material-icons-round text-lg text-indigo-500">terminal</span>
            <h2 className="font-medium text-theme-text">Event Hooks</h2>
            {entries.length > 0 && (
              <span className="px-2 py-0.5 text-xs bg-inset-light dark:bg-inset-dark text-theme-muted rounded">
                {entries.length}
              </span>
            )}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {entries.length === 0 && (
              <div className="px-4 py-8 text-center text-sm text-slate-400">
                No hooks configured. Add one below.
              </div>
            )}
            {entries.map((entry) => (
              <HookRow
                key={entry.id}
                entry={entry}
                isEditing={entry.id === editingId}
                onEdit={() => setEditingId(entry.id)}
                onRemove={() => setEntries(entries.filter((other) => other.id !== entry.id))}
                onSave={(command) => updateCommand(entry.id, command)}
                onCancel={() => setEditingId(null)}
              />
            ))}
          </div>
          <AddHookForm onAdd={(event, command) => addEntry(createEntry(event, command))} />
        </div>

        <ExamplesLibrary entries={entries} onUse={applyExample} />

        <div className="flex items-center gap-3 text-sm">
          <label className="text-theme-muted">Hook timeout</label>
          <input
            type="number"
            min={5}
            max={300}
            value={config.timeoutSeconds}
            onChange={(e) => config.setTimeoutSeconds(Number(e.target.value))}
            className="w-20 px-2 py-1.5 text-sm rounded-lg border border-input-light dark:border-input-dark bg-surface-light dark:bg-surface-dark text-theme-text focus:ring-2 focus:ring-indigo-500"
          />
          <span className="text-xs text-slate-400">seconds per command</span>
        </div>

        <HookErrorBanner status={status} />
      </div>
    </div>
  );
};

const NoWorkspace: React.FC = () => (
  <div className="h-full overflow-auto p-4">
    <div className="max-w-2xl mx-auto space-y-6">
      <AutomationTitle />
      <div className="text-center py-12">
        <span className="material-icons-round text-5xl text-slate-300 dark:text-slate-600 mb-3 block">
          settings_suggest
        </span>
        <p className="text-slate-500 mb-2">No sync workspace configured</p>
        <p className="text-sm text-slate-400">
          Set up Server Sync first — event hooks run with the sync workspace as their working
          directory.
        </p>
      </div>
    </div>
  </div>
);
