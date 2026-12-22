import { CodeEditor } from '../../editor/CodeEditor';
import type { editor } from 'monaco-editor';
import { useIsDarkMode } from '../../lib/use-dark-mode';

interface PlainTextEditorProps {
  value: string;
  onChange: (text: string) => void;
  language?: 'plaintext' | 'ini';
}

const OPTIONS: editor.IStandaloneEditorConstructionOptions = {
  minimap: { enabled: true, scale: 1, showSlider: 'always' },
  fontSize: 13,
  wordWrap: 'on',
  scrollBeyondLastLine: false,
  renderLineHighlight: 'line',
  folding: false,
};

/** Monaco for line-based text. Controlled, because reloads and restores replace the text. */
export function PlainTextEditor({ value, onChange, language = 'plaintext' }: PlainTextEditorProps) {
  const isDark = useIsDarkMode();
  return (
    <div className="flex-1 min-h-0 rounded-lg overflow-hidden border border-input-light dark:border-input-dark">
      <CodeEditor
        height="100%"
        defaultLanguage={language}
        theme={isDark ? 'vs-dark' : 'vs'}
        value={value}
        onChange={(text = '') => onChange(text)}
        options={OPTIONS}
      />
    </div>
  );
}
