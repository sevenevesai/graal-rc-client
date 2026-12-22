/**
 * Server Options IntelliSense for Monaco Editor
 * Provides autocomplete and hover documentation for serveroptions.txt
 */
import type * as Monaco from 'monaco-editor';
import {
  SERVER_OPTIONS,
  SERVER_OPTIONS_MAP,
  CATEGORY_LABELS,
  TYPE_LABELS,
} from './serveroptions-data';
import type { ServerOption } from './serveroptions-data';

let providersRegistered = false;

/** Registers completion and hover for `serveroptions.txt`, which is edited as an `ini` model. */
export function registerServerOptionsIntelliSense(monaco: typeof Monaco): void {
  if (providersRegistered) return;
  providersRegistered = true;

  monaco.languages.registerCompletionItemProvider('ini', {
    triggerCharacters: ['=', '\n'],
    provideCompletionItems: (model, position) => {
      const lineContent = model.getLineContent(position.lineNumber);
      const beforeCursor = lineContent.substring(0, position.column - 1);

      // If we're at the start of a line or after a newline, suggest option names
      if (beforeCursor.trim() === '' || !beforeCursor.includes('=')) {
        return {
          suggestions: SERVER_OPTIONS.map((opt) => ({
            label: opt.name,
            kind: monaco.languages.CompletionItemKind.Property,
            insertText: `${opt.name}=`,
            detail: `(${TYPE_LABELS[opt.type]}) ${CATEGORY_LABELS[opt.category]}`,
            documentation: {
              value: formatDocumentation(opt),
            },
            range: {
              startLineNumber: position.lineNumber,
              startColumn: 1,
              endLineNumber: position.lineNumber,
              endColumn: position.column,
            },
          })),
        };
      }

      // If we're after an = sign, suggest values based on the option type
      const match = beforeCursor.match(/^([a-zA-Z0-9_]+)\s*=\s*/);
      if (match) {
        const optionName = match[1].toLowerCase();
        const option = SERVER_OPTIONS_MAP.get(optionName);

        if (option) {
          return {
            suggestions: getValueSuggestions(monaco, option, {
              startLineNumber: position.lineNumber,
              endLineNumber: position.lineNumber,
              startColumn: model.getWordUntilPosition(position).startColumn,
              endColumn: position.column,
            }),
          };
        }
      }

      return { suggestions: [] };
    },
  });

  // Hover provider
  monaco.languages.registerHoverProvider('ini', {
    provideHover: (model, position) => {
      const lineContent = model.getLineContent(position.lineNumber);

      // Check if hovering over an option name (before =)
      const eqIndex = lineContent.indexOf('=');
      if (eqIndex > 0 && position.column <= eqIndex + 1) {
        const optionName = lineContent.substring(0, eqIndex).trim().toLowerCase();
        const option = SERVER_OPTIONS_MAP.get(optionName);

        if (option) {
          return {
            range: {
              startLineNumber: position.lineNumber,
              startColumn: 1,
              endLineNumber: position.lineNumber,
              endColumn: eqIndex + 1,
            },
            contents: [{ value: `**${option.name}**` }, { value: formatDocumentation(option) }],
          };
        }
      }

      // Check if hovering over a section header [Section Name]
      const sectionMatch = lineContent.match(/^\s*\[([^\]]+)\]/);
      if (sectionMatch) {
        return {
          range: {
            startLineNumber: position.lineNumber,
            startColumn: 1,
            endLineNumber: position.lineNumber,
            endColumn: lineContent.length + 1,
          },
          contents: [
            { value: `**Section: ${sectionMatch[1]}**` },
            {
              value:
                "Section headers organize options into logical groups. They are comments and don't affect functionality.",
            },
          ],
        };
      }

      return null;
    },
  });
}

/**
 * Format documentation for an option
 */
function formatDocumentation(opt: ServerOption): string {
  const lines: string[] = [];

  lines.push(opt.description);
  lines.push('');
  lines.push(`**Type:** \`${TYPE_LABELS[opt.type]}\``);
  lines.push(`**Category:** ${CATEGORY_LABELS[opt.category]}`);

  if (opt.defaultValue) {
    lines.push(`**Default:** \`${opt.defaultValue}\``);
  }

  if (opt.example) {
    lines.push('');
    lines.push(`**Example:**`);
    lines.push('```ini');
    lines.push(`${opt.name}=${opt.example}`);
    lines.push('```');
  }

  return lines.join('\n');
}

function getValueSuggestions(
  monaco: typeof Monaco,
  option: ServerOption,
  range: Monaco.IRange,
): Monaco.languages.CompletionItem[] {
  const value = (label: string, detail: string): Monaco.languages.CompletionItem => ({
    label,
    kind: monaco.languages.CompletionItemKind.Value,
    insertText: label,
    detail,
    range,
  });

  switch (option.type) {
    case 'boolean':
      return [value('true', 'Enable this option'), value('false', 'Disable this option')];
    case 'percentage':
      return [
        value('100', 'Maximum (100%)'),
        value('50', 'Half (50%)'),
        value('0', 'Disabled (0%)'),
      ];
    case 'list':
      return [
        ...(option.example ? [value(option.example, 'Example value')] : []),
        value('all', 'Allow all (if supported)'),
      ];
    default:
      return [
        ...(option.defaultValue ? [value(option.defaultValue, 'Default value')] : []),
        ...(option.example && option.example !== option.defaultValue
          ? [value(option.example, 'Example value')]
          : []),
      ];
  }
}
