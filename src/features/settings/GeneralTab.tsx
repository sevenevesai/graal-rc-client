import React from 'react';
import { EXTERNAL_EDITORS } from './app-settings';
import type { MassPmHandling } from '../../../shared/preferences';
import type { AppSettings, UpdateSetting } from './app-settings';
import { NpcImageCacheRow } from './NpcImageCacheRow';
import { INPUT_CLASS, NumberInput, PathPicker, SettingRow, Toggle } from './SettingsControls';

export type FolderSettingKey = 'downloadFolder' | 'logFolder' | 'levelEditorExtraImagesFolder';

export const GeneralTab: React.FC<{
  settings: AppSettings;
  onUpdate: UpdateSetting;
  onBrowseFolder: (key: FolderSettingKey) => void;
  onClearPmHistory?: () => void;
  pmHistoryCount?: number;
}> = ({ settings, onUpdate, onBrowseFolder, onClearPmHistory, pmHistoryCount = 0 }) => (
  <div className="space-y-5">
    <SettingRow label="Timestamp Messages" description="Show timestamps on chat messages">
      <Toggle
        checked={settings.timestampMessages}
        onChange={(checked) => onUpdate('timestampMessages', checked)}
      />
    </SettingRow>

    <SettingRow label="Nickname" description="Your display name in RC chat">
      <input
        type="text"
        value={settings.nickname}
        onChange={(e) => onUpdate('nickname', e.target.value)}
        placeholder="Enter nickname..."
        className={`w-48 ${INPUT_CLASS}`}
      />
    </SettingRow>

    <SettingRow label="Chat Font Size" description="Font size for chat messages">
      <NumberInput
        value={settings.chatFontSize}
        onChange={(v) => onUpdate('chatFontSize', v)}
        min={10}
        max={24}
        suffix="px"
      />
    </SettingRow>

    <SettingRow
      label="Minimize to Tray on Close"
      description="Keep running in system tray when closing window"
    >
      <Toggle
        checked={settings.minimizeToTray}
        onChange={(checked) => onUpdate('minimizeToTray', checked)}
      />
    </SettingRow>

    <SettingRow
      label="Notify on Private Messages"
      description="Show OS notification when a PM arrives and the window is not focused"
    >
      <Toggle
        checked={settings.pmNotifications}
        onChange={(checked) => onUpdate('pmNotifications', checked)}
      />
    </SettingRow>

    <div className="border-t border-theme-border pt-5">
      <SettingRow label="Download Folder" description="Default folder for file downloads" stacked>
        <PathPicker
          value={settings.downloadFolder}
          placeholder="Select download folder..."
          onBrowse={() => onBrowseFolder('downloadFolder')}
          onClear={() => onUpdate('downloadFolder', '')}
        />
      </SettingRow>
    </div>

    <div className="border-t border-theme-border pt-5">
      <SettingRow
        label="External Editor"
        description="Open synced workspaces in your preferred editor"
        stacked
        dataTutorial="settings-external-editor"
      >
        <div className="space-y-2">
          <select
            value={settings.externalEditor}
            onChange={(e) => onUpdate('externalEditor', e.target.value)}
            className={`w-full ${INPUT_CLASS}`}
          >
            {EXTERNAL_EDITORS.map((editor) => (
              <option key={editor.id} value={editor.id}>
                {editor.label}
              </option>
            ))}
          </select>
          {settings.externalEditor === 'custom' && (
            <input
              type="text"
              value={settings.externalEditorPath}
              onChange={(e) => onUpdate('externalEditorPath', e.target.value)}
              placeholder="Enter command (e.g., atom, vim, nvim)"
              className={`w-full ${INPUT_CLASS}`}
            />
          )}
        </div>
      </SettingRow>
    </div>

    <div className="border-t border-theme-border pt-5">
      <SettingRow label="Log RC Chat" description="Save chat messages to a log file">
        <Toggle
          checked={settings.logRcChat}
          onChange={(checked) => onUpdate('logRcChat', checked)}
        />
      </SettingRow>

      {settings.logRcChat && (
        <div className="mt-4 ml-4 pl-4 border-l-2 border-primary/30">
          <SettingRow label="Log Folder" description="Where to save chat logs" stacked>
            <PathPicker
              value={settings.logFolder}
              placeholder="Select log folder..."
              onBrowse={() => onBrowseFolder('logFolder')}
              onClear={() => onUpdate('logFolder', '')}
            />
          </SettingRow>
        </div>
      )}
    </div>

    <div className="border-t border-theme-border pt-5 space-y-4">
      <SettingRow
        label="Mass PM Handling"
        description="How to handle Mass Message notifications from players"
      >
        <select
          value={settings.massPmHandling}
          onChange={(e) => onUpdate('massPmHandling', e.target.value as MassPmHandling)}
          className={`w-48 ${INPUT_CLASS}`}
        >
          <option value="allow">Show All</option>
          <option value="ignore-online">Ignore If Online</option>
          <option value="ignore-all">Ignore All</option>
        </select>
      </SettingRow>

      <SettingRow
        label="Private Message History"
        description={
          pmHistoryCount > 0
            ? `${pmHistoryCount} conversation${pmHistoryCount !== 1 ? 's' : ''} stored`
            : 'No conversations stored'
        }
      >
        <button
          onClick={onClearPmHistory}
          disabled={pmHistoryCount === 0}
          className="px-3 py-1.5 text-sm bg-danger hover:opacity-90 disabled:bg-gray-300 dark:disabled:bg-slate-600 text-white disabled:text-gray-500 dark:disabled:text-slate-400 rounded-lg transition-colors disabled:cursor-not-allowed flex items-center gap-1.5"
        >
          <span className="material-icons-round text-sm">delete</span>
          Clear History
        </button>
      </SettingRow>
    </div>

    <div className="border-t border-theme-border pt-5">
      <NpcImageCacheRow
        value={settings.levelEditorExtraImagesFolder}
        onBrowse={() => onBrowseFolder('levelEditorExtraImagesFolder')}
        onClear={() => onUpdate('levelEditorExtraImagesFolder', '')}
      />
    </div>
  </div>
);
