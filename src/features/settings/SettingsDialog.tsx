import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ModalBackdrop } from '../../components/ModalBackdrop';
import { invoke } from '../../lib/ipc';
import { applyAppearance, loadSettings, saveSettings } from './app-settings';
import type { AppSettings, UpdateSetting } from './app-settings';
import { AppearanceTab } from './AppearanceTab';
import { DiagnosticsTab } from './DiagnosticsTab';
import { EditorTab } from './EditorTab';
import { GeneralTab } from './GeneralTab';
import type { FolderSettingKey } from './GeneralTab';
import { IntegrationsTab } from './IntegrationsTab';
import { MobileTab } from './MobileTab';
import { SnapshotsTab } from './SnapshotsTab';
import { syncSettingsToMainProcess } from './sync-main-process';
import { UpdatesTab } from './UpdatesTab';

type TabId =
  | 'general'
  | 'appearance'
  | 'editor'
  | 'snapshots'
  | 'updates'
  | 'integrations'
  | 'mobile'
  | 'diagnostics';

const TABS: readonly { id: TabId; icon: string; label: string; dataTutorial?: string }[] = [
  { id: 'general', icon: 'tune', label: 'General', dataTutorial: 'settings-tab-general' },
  { id: 'appearance', icon: 'palette', label: 'Appearance' },
  { id: 'editor', icon: 'code', label: 'Editor' },
  { id: 'snapshots', icon: 'backup', label: 'Snapshots', dataTutorial: 'settings-tab-snapshots' },
  { id: 'updates', icon: 'system_update', label: 'Updates' },
  {
    id: 'integrations',
    icon: 'hub',
    label: 'Integrations',
    dataTutorial: 'settings-tab-integrations',
  },
  { id: 'mobile', icon: 'smartphone', label: 'Mobile' },
  { id: 'diagnostics', icon: 'speed', label: 'Diagnostics' },
];

interface SettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSettingsChange?: (settings: AppSettings) => void;
  /** Used as the nickname until the user saves one. */
  currentNickname?: string;
  onClearPmHistory?: () => void;
  /** Number of conversations that have messages. */
  pmHistoryCount?: number;
}

function loadSettingsWithNickname(currentNickname: string): AppSettings {
  const loaded = loadSettings();
  if (!loaded.nickname && currentNickname) loaded.nickname = currentNickname;
  return loaded;
}

const SidebarTab: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: string;
  label: string;
  dataTutorial?: string;
}> = ({ active, onClick, icon, label, dataTutorial }) => (
  <button
    onClick={onClick}
    data-tutorial={dataTutorial}
    className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium border-l-2 transition-colors text-left ${
      active
        ? 'border-primary text-primary bg-primary/10'
        : 'border-transparent text-theme-muted hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100/70 dark:hover:bg-slate-700/50'
    }`}
  >
    <span className="material-icons-round text-lg">{icon}</span>
    {label}
  </button>
);

export const SettingsDialog: React.FC<SettingsDialogProps> = ({
  isOpen,
  onClose,
  onSettingsChange,
  currentNickname = '',
  onClearPmHistory,
  pmHistoryCount = 0,
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('general');
  const [settings, setSettings] = useState<AppSettings>(() =>
    loadSettingsWithNickname(currentNickname),
  );
  const initialSettingsRef = useRef<AppSettings | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const loaded = loadSettingsWithNickname(currentNickname);
    setSettings(loaded);
    initialSettingsRef.current = { ...loaded };
    setActiveTab('general');
  }, [isOpen, currentNickname]);

  const updateSetting: UpdateSetting = useCallback((key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleSave = useCallback(async () => {
    await syncSettingsToMainProcess(settings, initialSettingsRef.current);
    saveSettings(settings);
    onSettingsChange?.(settings);
    initialSettingsRef.current = { ...settings };
    onClose();
  }, [settings, onSettingsChange, onClose]);

  const handleBrowseFolder = useCallback(
    async (key: FolderSettingKey) => {
      try {
        const result = await invoke('select-folder');
        if (result.success && result.data) updateSetting(key, result.data);
      } catch (e) {
        console.error('Failed to open folder picker:', e);
      }
    },
    [updateSetting],
  );

  // Appearance edits preview live, so cancelling has to put the saved look back.
  const handleCancel = useCallback(() => {
    if (initialSettingsRef.current) applyAppearance(initialSettingsRef.current);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCancel();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleSave();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleCancel, handleSave]);

  if (!isOpen) return null;

  const content = {
    general: (
      <GeneralTab
        settings={settings}
        onUpdate={updateSetting}
        onBrowseFolder={handleBrowseFolder}
        onClearPmHistory={onClearPmHistory}
        pmHistoryCount={pmHistoryCount}
      />
    ),
    appearance: <AppearanceTab settings={settings} onUpdate={updateSetting} />,
    editor: <EditorTab settings={settings} onUpdate={updateSetting} />,
    snapshots: <SnapshotsTab settings={settings} onUpdate={updateSetting} />,
    updates: <UpdatesTab settings={settings} onUpdate={updateSetting} />,
    integrations: <IntegrationsTab />,
    mobile: <MobileTab />,
    diagnostics: <DiagnosticsTab />,
  }[activeTab];

  return (
    <ModalBackdrop
      onBackdropClick={handleCancel}
      className="fixed inset-0 z-[9999] flex items-start justify-center pt-[8vh] bg-black/50 overflow-y-auto"
    >
      <div
        className="bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl w-full max-w-[800px] mx-4 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-theme-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-inset-light dark:bg-inset-dark flex items-center justify-center">
              <span className="material-icons-round text-theme-text">settings</span>
            </div>
            <h3 className="text-lg font-semibold text-theme-text">Settings</h3>
          </div>
          <button
            onClick={handleCancel}
            className="p-1.5 rounded-lg hover:bg-hover-light dark:hover:bg-hover-dark text-gray-400 transition-colors"
            data-tutorial="settings-close-button"
          >
            <span className="material-icons-round">close</span>
          </button>
        </div>

        <div className="flex">
          <div className="w-44 flex-shrink-0 border-r border-theme-border py-2 bg-gray-50/60 dark:bg-slate-800/40">
            {TABS.map((tab) => (
              <SidebarTab
                key={tab.id}
                active={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                icon={tab.icon}
                label={tab.label}
                dataTutorial={tab.dataTutorial}
              />
            ))}
          </div>

          <div className="flex-1 min-w-0 p-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
            {content}
          </div>
        </div>

        <div className="flex justify-end gap-3 px-6 py-4 border-t border-theme-border bg-surface-light dark:bg-surface-dark/50">
          <button
            onClick={handleCancel}
            className="px-4 py-2 text-sm text-theme-muted hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors flex items-center gap-1.5"
          >
            <span className="material-icons-round text-lg">save</span>
            Save
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
};
