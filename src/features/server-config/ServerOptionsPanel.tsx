import { CodeEditor } from '../../editor/CodeEditor';
import type { editor } from 'monaco-editor';
import { registerServerOptionsIntelliSense } from '../../editor/serveroptions-intellisense';
import { invoke } from '../../lib/ipc';
import { useIsDarkMode } from '../../lib/use-dark-mode';
import { loadSettings } from '../settings/app-settings';
import { commaTextToPlain, plainToCommaText } from '../../lib/comma-text';
import { ServerFilePanel, type PanelAccent } from './ServerFilePanel';
import { useRemoteDraft } from '../../lib/use-remote-draft';

const ACCENT: PanelAccent = {
  iconBox: 'bg-info/20 border-info/50',
  icon: 'text-info',
  saveButton: 'bg-info hover:bg-info',
};

const EDITOR_OPTIONS: editor.IStandaloneEditorConstructionOptions = {
  minimap: { enabled: true, scale: 1, showSlider: 'always' },
  fontSize: 13,
  wordWrap: 'on',
  scrollBeyondLastLine: false,
  renderLineHighlight: 'line',
  padding: { top: 8, bottom: 8 },
  quickSuggestions: true,
};

async function loadOptions(): Promise<string> {
  const result = await invoke('get-server-options', {
    skipBackup: !loadSettings().autoBackupServerOptions,
  });
  if (!result.success) throw new Error(result.error);
  return commaTextToPlain(result.options);
}

async function saveOptions(text: string): Promise<void> {
  const result = await invoke('set-server-options', {
    options: plainToCommaText(text),
    skipBackup: !loadSettings().autoBackupServerOptions,
  });
  if (!result.success) throw new Error(result.error);
}

export function ServerOptionsPanel() {
  const file = useRemoteDraft({ load: loadOptions, save: saveOptions });
  const isDark = useIsDarkMode();

  return (
    <ServerFilePanel
      area="server-options"
      title="Server Options"
      subtitle="serveroptions.txt"
      icon="tune"
      accent={ACCENT}
      file={file}
      language="ini"
    >
      {(text, setText) => (
        <div className="flex-1 overflow-hidden relative">
          <CodeEditor
            height="100%"
            defaultLanguage="ini"
            theme={isDark ? 'vs-dark' : 'vs'}
            value={text}
            onChange={(value = '') => setText(value)}
            beforeMount={registerServerOptionsIntelliSense}
            options={EDITOR_OPTIONS}
          />
        </div>
      )}
    </ServerFilePanel>
  );
}
