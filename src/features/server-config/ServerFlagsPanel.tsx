import { CodeEditor } from '../../editor/CodeEditor';
import type { editor } from 'monaco-editor';
import { invoke } from '../../lib/ipc';
import { useIsDarkMode } from '../../lib/use-dark-mode';
import { loadSettings } from '../settings/app-settings';
import { parseFlagLines } from './flag-lines';
import {
  registerServerFlagsLanguage,
  SERVER_FLAGS_LANGUAGE,
  SERVER_FLAGS_THEMES,
} from './server-flags-language';
import { ServerFilePanel, type PanelAccent } from './ServerFilePanel';
import { useRemoteDraft } from '../../lib/use-remote-draft';

const ACCENT: PanelAccent = {
  iconBox: 'bg-orange-100 dark:bg-orange-900/50 border-orange-200 dark:border-orange-700/50',
  icon: 'text-orange-600 dark:text-orange-400',
  saveButton: 'bg-orange-600 hover:bg-orange-500',
};

const EDITOR_OPTIONS: editor.IStandaloneEditorConstructionOptions = {
  minimap: { enabled: false },
  fontSize: 13,
  wordWrap: 'on',
  scrollBeyondLastLine: false,
  renderLineHighlight: 'line',
  padding: { top: 8, bottom: 8 },
};

async function loadFlags(): Promise<string> {
  const settings = loadSettings();
  const result = await invoke('get-server-flags', {
    skipBackup: !settings.autoBackupServerFlags,
    capturePackets: settings.debugCaptureServerFlags,
  });
  if (!result.success) throw new Error(result.error);
  return result.flags;
}

async function saveFlags(text: string): Promise<void> {
  const result = await invoke('set-server-flags', {
    flags: parseFlagLines(text),
    skipBackup: !loadSettings().autoBackupServerFlags,
  });
  if (!result.success) throw new Error(result.error);
}

export function ServerFlagsPanel() {
  const file = useRemoteDraft({ load: loadFlags, save: saveFlags });
  const isDark = useIsDarkMode();
  const flagCount = parseFlagLines(file.draft ?? '').length;

  return (
    <ServerFilePanel
      area="server-flags"
      title="Server Flags"
      subtitle={`${flagCount} flag${flagCount !== 1 ? 's' : ''}`}
      icon="flag"
      accent={ACCENT}
      file={file}
      language={SERVER_FLAGS_LANGUAGE}
    >
      {(text, setText) => (
        <>
          <div className="mx-4 mt-3 px-4 py-2 bg-info/10 border border-info/30 rounded-lg flex items-center gap-2">
            <span className="material-icons-round text-info text-sm">info</span>
            <span className="text-xs text-info">
              One flag per line in <code className="bg-info/20 px-1 rounded">key=value</code>{' '}
              format. Accessible via <code className="bg-info/20 px-1 rounded">serverflag.key</code>{' '}
              in scripts.
            </span>
          </div>
          <div className="flex-1 overflow-hidden relative mt-3">
            <CodeEditor
              height="100%"
              defaultLanguage={SERVER_FLAGS_LANGUAGE}
              theme={isDark ? SERVER_FLAGS_THEMES.dark : SERVER_FLAGS_THEMES.light}
              value={text}
              onChange={(value = '') => setText(value)}
              beforeMount={registerServerFlagsLanguage}
              options={EDITOR_OPTIONS}
            />
          </div>
        </>
      )}
    </ServerFilePanel>
  );
}
