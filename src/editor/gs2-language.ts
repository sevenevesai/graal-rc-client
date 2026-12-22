/** GS2 language registration for Monaco: configuration, Monarch tokenizer and themes. */
import type * as Monaco from 'monaco-editor';

export function registerGS2Language(monaco: typeof Monaco): void {
  const languages = monaco.languages.getLanguages();
  if (languages.some((l) => l.id === 'gs2')) {
    return;
  }

  monaco.languages.register({ id: 'gs2' });

  monaco.languages.setLanguageConfiguration('gs2', {
    comments: {
      lineComment: '//',
      blockComment: ['/*', '*/'],
    },
    brackets: [
      ['{', '}'],
      ['[', ']'],
      ['(', ')'],
    ],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"', notIn: ['string'] },
      { open: "'", close: "'", notIn: ['string', 'comment'] },
      { open: '/*', close: '*/', notIn: ['string'] },
    ],
    surroundingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
    folding: {
      markers: {
        start: /^\s*\/\/\s*#?region\b/,
        end: /^\s*\/\/\s*#?endregion\b/,
      },
    },
    indentationRules: {
      increaseIndentPattern: /^.*\{[^}"']*$/,
      decreaseIndentPattern: /^(.*\*\/)?\s*\}.*$/,
    },
    wordPattern: /(-?\d*\.\d\w*)|([^`~!@#%^&*()\-=+[{\]}\\|;:'",.<>/?\s]+)/g,
    onEnterRules: [
      {
        beforeText: /^\s*\{$/,
        action: { indentAction: monaco.languages.IndentAction.Indent },
      },
    ],
  });

  monaco.languages.setMonarchTokensProvider('gs2', {
    defaultToken: '',
    tokenPostfix: '.gs2',

    operators: [
      '=',
      '>',
      '<',
      '!',
      '~',
      '?',
      ':',
      '==',
      '<=',
      '>=',
      '!=',
      '&&',
      '||',
      '++',
      '--',
      '+',
      '-',
      '*',
      '/',
      '&',
      '|',
      '^',
      '%',
      '<<',
      '>>',
      '>>>',
      '@',
      '+=',
      '-=',
      '*=',
      '/=',
      '&=',
      '|=',
      '^=',
      '%=',
      '<<=',
      '>>=',
      '>>>=',
    ],

    symbols: /[=><!~?:&|+\-*/^%@]+/,

    escapes: /\\(?:[abfnrtv\\"']|x[0-9A-Fa-f]{1,4}|u[0-9A-Fa-f]{4}|U[0-9A-Fa-f]{8})/,

    tokenizer: {
      root: [
        [/\/\/.*$/, 'comment'],
        [/\/\*/, 'comment', '@comment'],

        [/"([^"\\]|\\.)*$/, 'string.invalid'],
        [/'([^'\\]|\\.)*$/, 'string.invalid'],
        [/"/, 'string', '@string_double'],
        [/'/, 'string', '@string_single'],

        [/\b(Gui[A-Za-z]+Ctrl|GuiControl|GuiFlash)\b/, 'type.gui'],

        [/\bon[A-Z][a-zA-Z]*\b/, 'entity.event'],

        [
          /\b(if|else|elseif|for|while|do|switch|case|default|break|continue|return|with|in)\b/,
          'keyword.control',
        ],
        [
          /\b(function|public|private|new|enum|class|extends|static|protected)\b/,
          'keyword.declaration',
        ],
        [/\b(temp|const|var|join|leave)\b/, 'keyword.other'],

        [/\b(true|false|null|nil|NULL|pi)\b/, 'constant.language'],

        [
          /\b(this|thiso|player|level|clientr|serverr|client|server|global|params|npc)\b/,
          'variable.language.scope',
        ],

        [
          /\b(allplayers|players|npcs|items|signs|compus|bombs|darts|arrows|save|attr)\b/,
          'variable.language.collection',
        ],

        [
          /\b(mudmaxhp|mudmaxsp|mudlevel|mudmoney|mudclass|archname|mudname|mudexp|mudstr|muddex|mudcon|mudint|mudcha|mudhp|mudsp)\b/,
          'variable.mudlib',
        ],

        [/\b0[xX][0-9a-fA-F]+\b/, 'number.hex'],
        [/\b[0-9]+\.[0-9]+\b/, 'number.float'],
        [/\b[0-9]+\b/, 'number'],

        [/[a-zA-Z_][a-zA-Z0-9_]*(?=\s*\()/, 'entity.name.function'],

        [/(?<=\.)[a-zA-Z_][a-zA-Z0-9_]*/, 'variable.property'],

        [/[a-zA-Z_][a-zA-Z0-9_]*/, 'identifier'],

        [
          /@symbols/,
          {
            cases: {
              '@operators': 'operator',
              '@default': '',
            },
          },
        ],

        [/[{}()[\]]/, '@brackets'],
        [/[;,.]/, 'delimiter'],

        [/[ \t\r\n]+/, ''],
      ],

      comment: [
        [/[^/*]+/, 'comment'],
        [/\*\//, 'comment', '@pop'],
        [/[/*]/, 'comment'],
      ],

      string_double: [
        [/[^\\"]+/, 'string'],
        [/@escapes/, 'string.escape'],
        [/\\./, 'string.escape.invalid'],
        [/"/, 'string', '@pop'],
      ],

      string_single: [
        [/[^\\']+/, 'string'],
        [/@escapes/, 'string.escape'],
        [/\\./, 'string.escape.invalid'],
        [/'/, 'string', '@pop'],
      ],
    },
  });
}

export function defineGS2Theme(monaco: typeof Monaco): void {
  monaco.editor.defineTheme('gs2-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },

      { token: 'string', foreground: 'CE9178' },
      { token: 'string.escape', foreground: 'D7BA7D' },
      { token: 'string.invalid', foreground: 'F44747' },

      { token: 'number', foreground: 'B5CEA8' },
      { token: 'number.hex', foreground: 'B5CEA8' },
      { token: 'number.float', foreground: 'B5CEA8' },

      { token: 'keyword.control', foreground: 'C586C0' },
      { token: 'keyword.declaration', foreground: '569CD6' },
      { token: 'keyword.other', foreground: '569CD6' },

      { token: 'constant.language', foreground: '569CD6' },

      { token: 'variable.language.scope', foreground: '9CDCFE' },
      { token: 'variable.language.collection', foreground: '9CDCFE' },
      { token: 'variable.mudlib', foreground: 'DCDCAA' },
      { token: 'variable.property', foreground: '9CDCFE' },

      { token: 'entity.name.function', foreground: 'DCDCAA' },
      { token: 'entity.event', foreground: '4EC9B0', fontStyle: 'bold' },

      { token: 'type.gui', foreground: '4EC9B0' },

      { token: 'operator', foreground: 'D4D4D4' },

      { token: 'identifier', foreground: '9CDCFE' },

      { token: 'delimiter', foreground: 'D4D4D4' },
    ],
    colors: {
      'editor.background': '#1E1E1E',
      'editor.foreground': '#D4D4D4',
      'editor.lineHighlightBackground': '#2D2D30',
      'editor.selectionBackground': '#264F78',
      'editor.inactiveSelectionBackground': '#3A3D41',
      'editorCursor.foreground': '#AEAFAD',
      'editorWhitespace.foreground': '#3B3B3B',
      'editorIndentGuide.background': '#404040',
      'editorIndentGuide.activeBackground': '#707070',
      'editor.selectionHighlightBackground': '#ADD6FF26',
      'editorBracketMatch.background': '#0064001A',
      'editorBracketMatch.border': '#888888',
    },
  });

  monaco.editor.defineTheme('gs2-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '008000', fontStyle: 'italic' },
      { token: 'string', foreground: 'A31515' },
      { token: 'number', foreground: '098658' },
      { token: 'keyword.control', foreground: 'AF00DB' },
      { token: 'keyword.declaration', foreground: '0000FF' },
      { token: 'keyword.other', foreground: '0000FF' },
      { token: 'constant.language', foreground: '0000FF' },
      { token: 'variable.language.scope', foreground: '001080' },
      { token: 'variable.language.collection', foreground: '001080' },
      { token: 'variable.mudlib', foreground: '795E26' },
      { token: 'entity.name.function', foreground: '795E26' },
      { token: 'entity.event', foreground: '267F99', fontStyle: 'bold' },
      { token: 'type.gui', foreground: '267F99' },
    ],
    colors: {
      'editor.background': '#FFFFFF',
      'editor.foreground': '#000000',
      'editor.lineHighlightBackground': '#F7F7F7',
    },
  });
}
