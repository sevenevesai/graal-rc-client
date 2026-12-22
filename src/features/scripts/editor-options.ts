import type { editor } from 'monaco-editor';

export interface EditorSettings {
  fontSize: number;
  tabSize: number;
  minimap: boolean;
  lineNumbers: boolean;
  wordWrap: boolean;
  /** Empty for the default monospace stack. */
  fontFamily: string;
}

export const DEFAULT_EDITOR_SETTINGS: EditorSettings = {
  fontSize: 14,
  tabSize: 4,
  minimap: true,
  lineNumbers: true,
  wordWrap: false,
  fontFamily: '',
};

const FALLBACK_FONTS = "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, monospace";

function commonOptions(
  settings: EditorSettings,
  readOnly: boolean,
): editor.IStandaloneEditorConstructionOptions {
  return {
    readOnly,
    fontSize: settings.fontSize,
    fontFamily: settings.fontFamily || FALLBACK_FONTS,
    lineNumbers: settings.lineNumbers ? 'on' : 'off',
    renderLineHighlight: 'line',
    minimap: {
      enabled: settings.minimap,
      maxColumn: 80,
      renderCharacters: false,
      showSlider: 'mouseover',
    },
    padding: { top: 8, bottom: 8 },
  };
}

export function flagsEditorOptions(
  settings: EditorSettings,
  readOnly: boolean,
): editor.IStandaloneEditorConstructionOptions {
  return {
    ...commonOptions(settings, readOnly),
    wordWrap: 'on',
    scrollBeyondLastLine: false,
    folding: false,
  };
}

export function scriptEditorOptions(
  settings: EditorSettings,
  readOnly: boolean,
): editor.IStandaloneEditorConstructionOptions {
  return {
    ...commonOptions(settings, readOnly),
    fontLigatures: true,
    lineHeight: Math.round(settings.fontSize * 1.5),
    tabSize: settings.tabSize,
    insertSpaces: true,
    wordWrap: settings.wordWrap ? 'on' : 'off',
    lineNumbersMinChars: 4,

    foldingStrategy: 'indentation',
    bracketPairColorization: { enabled: true },
    guides: { bracketPairs: true, indentation: true, highlightActiveIndentation: true },

    autoClosingBrackets: 'always',
    autoClosingQuotes: 'always',
    autoIndent: 'full',
    formatOnPaste: true,
    formatOnType: true,

    quickSuggestions: { other: true, comments: false, strings: false },
    snippetSuggestions: 'inline',
    suggest: { preview: true },
    parameterHints: { enabled: true, cycle: true },

    scrollbar: {
      vertical: 'visible',
      horizontal: 'visible',
      useShadows: false,
      verticalScrollbarSize: 10,
      horizontalScrollbarSize: 10,
    },
    smoothScrolling: true,
    mouseWheelZoom: true,

    cursorBlinking: 'smooth',
    cursorSmoothCaretAnimation: 'on',
    cursorWidth: 2,
  };
}
