import { useMemo, useState } from 'react';
import { invoke } from '../../lib/ipc';
import { loadSettings } from '../settings/app-settings';
import { AddRuleDialog } from './AddRuleDialog';
import { commaTextToPlain, plainToCommaText } from '../../lib/comma-text';
import {
  appendRules,
  buildFolderTree,
  insertRules,
  parseRules,
  removeRules,
  ROOT_FOLDER,
  searchFolders,
  visibleFolders,
  withFileType,
  type FilePattern,
  type RuleType,
} from './folder-config';
import { FolderConfigTextEditor } from './FolderConfigTextEditor';
import { FolderPatternList } from './FolderPatternList';
import { FolderTreeView } from './FolderTreeView';
import { ServerFilePanel, type PanelAccent } from './ServerFilePanel';
import { useRemoteDraft } from '../../lib/use-remote-draft';

const ACCENT: PanelAccent = {
  iconBox: 'bg-warning/20 border-warning/50',
  icon: 'text-warning',
  saveButton: 'bg-warning hover:bg-warning',
};

async function loadConfig(): Promise<string> {
  const result = await invoke('get-folder-config', {
    skipBackup: !loadSettings().autoBackupFolderConfig,
  });
  if (!result.success) throw new Error(result.error);
  return commaTextToPlain(result.config);
}

async function saveConfig(text: string): Promise<void> {
  const result = await invoke('set-folder-config', {
    config: plainToCommaText(text),
    skipBackup: !loadSettings().autoBackupFolderConfig,
  });
  if (!result.success) throw new Error(result.error);
}

export function FolderConfigPanel() {
  const file = useRemoteDraft({ load: loadConfig, save: saveConfig });

  return (
    <ServerFilePanel
      area="folder-config"
      title="Folder Configuration"
      subtitle="folderconfig.txt"
      icon="folder"
      accent={ACCENT}
      file={file}
      language="plaintext"
    >
      {(text, setText) => <FolderConfigEditor text={text} onChange={setText} />}
    </ServerFilePanel>
  );
}

interface FolderConfigEditorProps {
  text: string;
  onChange: (text: string) => void;
}

function FolderConfigEditor({ text, onChange }: FolderConfigEditorProps) {
  const [viewMode, setViewMode] = useState<'tree' | 'text'>('tree');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [autoAddFile, setAutoAddFile] = useState(true);
  const [isAddingRule, setIsAddingRule] = useState(false);
  const { isExpanded, toggle } = useExpandedFolders();

  const rules = useMemo(() => parseRules(text), [text]);
  const { nodes, patternsByFolder } = useMemo(() => buildFolderTree(rules), [rules]);
  const shownNodes = searchTerm
    ? searchFolders(nodes, searchTerm)
    : visibleFolders(nodes, isExpanded);

  const toggleType = ({ pattern, types }: FilePattern, type: RuleType) => {
    if (types.has(type)) {
      onChange(removeRules(text, pattern, type));
      return;
    }
    const added = autoAddFile ? withFileType([type], pattern) : [type];
    onChange(
      insertRules(
        text,
        added.filter((other) => !types.has(other)),
        pattern,
      ),
    );
  };

  return (
    <>
      <div className="px-4 py-2 border-b border-theme-border flex items-center gap-3 bg-surface-light dark:bg-surface-dark">
        <div className="flex rounded-lg border border-theme-border overflow-hidden divide-x divide-theme-border">
          <ViewModeButton
            label="Tree"
            icon="account_tree"
            isActive={viewMode === 'tree'}
            onClick={() => setViewMode('tree')}
          />
          <ViewModeButton
            label="Text"
            icon="code"
            isActive={viewMode === 'text'}
            onClick={() => setViewMode('text')}
          />
        </div>

        {viewMode === 'tree' && (
          <div className="relative flex-1 max-w-xs">
            <span className="material-icons-round absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg">
              search
            </span>
            <input
              type="text"
              placeholder="Search folders..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-1.5 bg-inset-light dark:bg-inset-dark border border-input-light dark:border-input-dark rounded-lg text-sm text-theme-text placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>
        )}

        <button
          onClick={() => setIsAddingRule(true)}
          className="ml-auto px-3 py-1.5 bg-primary/10 text-primary rounded-lg text-sm font-medium hover:bg-primary/20 transition-colors flex items-center gap-1.5"
        >
          <span className="material-icons-round text-lg">add</span>
          Add Rule
        </button>
      </div>

      <div className="flex-1 overflow-hidden flex">
        {viewMode === 'text' ? (
          <FolderConfigTextEditor text={text} onChange={onChange} />
        ) : (
          <>
            <div className="w-80 border-r border-theme-border overflow-y-auto bg-surface-light dark:bg-surface-dark/50">
              <FolderTreeView
                nodes={shownNodes}
                selectedPath={selectedFolder}
                isExpanded={isExpanded}
                onSelect={setSelectedFolder}
                onToggle={toggle}
                emptyText="No matching folders"
              />
            </div>
            <div className="flex-1 flex flex-col bg-background-light dark:bg-background-dark">
              {selectedFolder === null ? (
                <NoFolderSelected />
              ) : (
                <FolderPatternList
                  folder={selectedFolder}
                  patterns={patternsByFolder.get(selectedFolder) ?? []}
                  onToggleType={toggleType}
                  onDelete={({ pattern }) => onChange(removeRules(text, pattern))}
                  autoAddFile={autoAddFile}
                  onAutoAddFileChange={setAutoAddFile}
                />
              )}
            </div>
          </>
        )}
      </div>

      <div className="px-4 py-1.5 flex items-center justify-between text-xs text-gray-500 dark:text-slate-500 bg-surface-light dark:bg-surface-dark border-t border-theme-border">
        <span>
          {rules.length} rules | {nodes.length} folders
          {viewMode === 'text' && ` | ${text.split('\n').length} lines`}
        </span>
        <span>UTF-8</span>
      </div>

      {isAddingRule && (
        <AddRuleDialog
          initialPattern={
            selectedFolder === null || selectedFolder === ROOT_FOLDER ? '' : `${selectedFolder}/`
          }
          autoAddFile={autoAddFile}
          onAdd={(types, pattern) => {
            onChange(appendRules(text, types, pattern));
            setIsAddingRule(false);
          }}
          onCancel={() => setIsAddingRule(false)}
        />
      )}
    </>
  );
}

/** Top-level folders start expanded and all others collapsed; only departures are stored. */
function useExpandedFolders() {
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set());

  const isExpanded = (path: string) => !path.includes('/') !== toggled.has(path);
  const toggle = (path: string) =>
    setToggled((prev) => {
      const next = new Set(prev);
      if (!next.delete(path)) next.add(path);
      return next;
    });

  return { isExpanded, toggle };
}

interface ViewModeButtonProps {
  label: string;
  icon: string;
  isActive: boolean;
  onClick: () => void;
}

function ViewModeButton({ label, icon, isActive, onClick }: ViewModeButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 text-sm font-medium flex items-center gap-1.5 transition-colors ${
        isActive
          ? 'bg-primary/10 text-primary'
          : 'bg-surface-light dark:bg-surface-dark text-theme-muted hover:bg-gray-50 dark:hover:bg-slate-700'
      }`}
    >
      <span className="material-icons-round text-lg">{icon}</span>
      {label}
    </button>
  );
}

function NoFolderSelected() {
  return (
    <div className="flex-1 flex items-center justify-center text-gray-400 dark:text-slate-500">
      <div className="text-center">
        <span className="material-icons-round text-5xl mb-3 block">touch_app</span>
        <p className="text-lg font-medium">Select a folder</p>
        <p className="text-sm">Click a folder in the tree to view and edit its patterns</p>
      </div>
    </div>
  );
}
