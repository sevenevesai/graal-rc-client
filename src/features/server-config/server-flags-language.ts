import type * as Monaco from 'monaco-editor';

export const SERVER_FLAGS_LANGUAGE = 'serverflags';
export const SERVER_FLAGS_THEMES = { dark: 'serverflags-dark', light: 'serverflags-light' };

/** Highlighting for `server.key=value` lines. Safe to call on every editor mount. */
export function registerServerFlagsLanguage(monaco: typeof Monaco): void {
  if (monaco.languages.getLanguages().some(({ id }) => id === SERVER_FLAGS_LANGUAGE)) return;

  monaco.languages.register({ id: SERVER_FLAGS_LANGUAGE });
  monaco.languages.setMonarchTokensProvider(SERVER_FLAGS_LANGUAGE, {
    tokenizer: {
      root: [
        // `server.` flags are private to the server, `serverr.` flags are readable by clients.
        [/serverr?\.[\w.]+/, 'variable.name'],
        [/=/, 'delimiter'],
        [/"[^"]*"/, 'string'],
        [/-?\d+\.?\d*/, 'number'],
        [/,/, 'delimiter.comma'],
        [/[^\s,="]+/, 'identifier'],
      ],
    },
  });

  monaco.editor.defineTheme(SERVER_FLAGS_THEMES.dark, {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'variable.name', foreground: 'F97316', fontStyle: 'bold' },
      { token: 'delimiter', foreground: '9CA3AF' },
      { token: 'delimiter.comma', foreground: '6B7280' },
      { token: 'string', foreground: '34D399' },
      { token: 'number', foreground: '60A5FA' },
      { token: 'identifier', foreground: 'E5E7EB' },
    ],
    colors: {},
  });
  monaco.editor.defineTheme(SERVER_FLAGS_THEMES.light, {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'variable.name', foreground: 'EA580C', fontStyle: 'bold' },
      { token: 'delimiter', foreground: '6B7280' },
      { token: 'delimiter.comma', foreground: '9CA3AF' },
      { token: 'string', foreground: '059669' },
      { token: 'number', foreground: '2563EB' },
      { token: 'identifier', foreground: '374151' },
    ],
    colors: {},
  });
}
