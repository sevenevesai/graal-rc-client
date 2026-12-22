/** Monaco completion, hover and signature-help providers over the GS2 dataset. */
import type * as Monaco from 'monaco-editor';

import {
  ALL_FUNCTIONS,
  EVENTS_MAP,
  FUNCTIONS_MAP,
  GLOBALS_MAP,
  LEVEL_PROPS_MAP,
  NPC_PROPS_MAP,
  PLAYER_PROPS_MAP,
} from './gs2/dataset';
import { EVENTS } from './gs2/events';
import { GLOBAL_VARIABLES } from './gs2/global-variables';
import { KEYWORDS } from './gs2/keywords';
import { LEVEL_PROPERTIES } from './gs2/level-properties';
import { NPC_PROPERTIES } from './gs2/npc-properties';
import { PLAYER_PROPERTIES } from './gs2/player-properties';
import type { PropertyInfo } from './gs2/types';

const LANGUAGE_ID = 'gs2';

/** Property set offered after `<receiver>.`; a script's `this` is its NPC or weapon object. */
function memberPropertiesFor(receiver: string): PropertyInfo[] | null {
  switch (receiver) {
    case 'player':
      return PLAYER_PROPERTIES;
    case 'npc':
    case 'this':
    case 'thiso':
      return NPC_PROPERTIES;
    case 'level':
      return LEVEL_PROPERTIES;
    default:
      return null;
  }
}

/** `<receiver>.` immediately before the cursor, optionally followed by a partial member name. */
const MEMBER_ACCESS_RE = /(?:^|[^\w.])(player|npc|this|thiso|level)\.\w*$/;

function textBeforeCursor(model: Monaco.editor.ITextModel, position: Monaco.Position): string {
  return model.getValueInRange({
    startLineNumber: position.lineNumber,
    startColumn: 1,
    endLineNumber: position.lineNumber,
    endColumn: position.column,
  });
}

function registerCompletions(monaco: typeof Monaco): void {
  const { CompletionItemKind, CompletionItemInsertTextRule } = monaco.languages;

  function memberSuggestions(props: PropertyInfo[], range: Monaco.IRange) {
    return props.map((p) => ({
      label: p.name,
      kind: p.readonly ? CompletionItemKind.Constant : CompletionItemKind.Field,
      insertText: p.name,
      detail: `${p.type}${p.readonly ? ' (readonly)' : ''}`,
      documentation: { value: p.description },
      range,
    }));
  }

  monaco.languages.registerCompletionItemProvider(LANGUAGE_ID, {
    triggerCharacters: ['.'],
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const receiver = textBeforeCursor(model, position).match(MEMBER_ACCESS_RE)?.[1];
      if (receiver) {
        // A known receiver without a property set gets nothing, not the global list.
        const props = memberPropertiesFor(receiver);
        return { suggestions: props ? memberSuggestions(props, range) : [] };
      }

      const suggestions: Monaco.languages.CompletionItem[] = [
        ...ALL_FUNCTIONS.map((f) => ({
          label: f.name,
          kind: CompletionItemKind.Function,
          insertText: f.name + (f.parameters.length > 0 ? '($0)' : '()'),
          insertTextRules: CompletionItemInsertTextRule.InsertAsSnippet,
          detail: f.signature,
          documentation: {
            value: `**${f.signature}**\n\n${f.description}\n\n**Returns:** ${f.returns}`,
          },
          range,
        })),
        ...EVENTS.map((e) => ({
          label: e.name,
          kind: CompletionItemKind.Event,
          insertText: `function ${e.name}() {\n\t$0\n}`,
          insertTextRules: CompletionItemInsertTextRule.InsertAsSnippet,
          detail: `Event (${e.scope})`,
          documentation: { value: e.description },
          range,
        })),
        ...GLOBAL_VARIABLES.map((g) => ({
          label: g.name,
          kind: g.readonly ? CompletionItemKind.Constant : CompletionItemKind.Variable,
          insertText: g.name,
          detail: `${g.type}${g.readonly ? ' (readonly)' : ''}`,
          documentation: { value: g.description },
          range,
        })),
        ...KEYWORDS.map((k) => ({
          label: k,
          kind: CompletionItemKind.Keyword,
          insertText: k,
          range,
        })),
      ];
      return { suggestions };
    },
  });
}

function registerHover(monaco: typeof Monaco): void {
  monaco.languages.registerHoverProvider(LANGUAGE_ID, {
    provideHover: (model, position) => {
      const word = model.getWordAtPosition(position);
      if (!word) return null;
      const lower = word.word.toLowerCase();

      const func = FUNCTIONS_MAP.get(lower);
      if (func) {
        const parameters = func.parameters
          .map(
            (p) =>
              `- \`${p.name}\`: ${p.type}${p.optional ? ' (optional)' : ''} - ${p.description}`,
          )
          .join('\n');
        return {
          contents: [
            { value: `**${func.signature}**` },
            { value: func.description },
            { value: `**Returns:** \`${func.returns}\`` },
            ...(parameters ? [{ value: `**Parameters:**\n${parameters}` }] : []),
          ],
        };
      }

      const event = EVENTS_MAP.get(word.word);
      if (event) {
        return {
          contents: [
            { value: `**Event: ${event.name}**` },
            { value: event.description },
            { value: `**Scope:** ${event.scope}` },
          ],
        };
      }

      const global = GLOBALS_MAP.get(lower);
      if (global) {
        return {
          contents: [
            {
              value: `**${global.name}**: \`${global.type}\`${global.readonly ? ' *(readonly)*' : ''}`,
            },
            { value: global.description },
          ],
        };
      }

      const prop =
        PLAYER_PROPS_MAP.get(lower) || NPC_PROPS_MAP.get(lower) || LEVEL_PROPS_MAP.get(lower);
      if (prop) {
        return {
          contents: [
            { value: `**${prop.name}**: \`${prop.type}\`${prop.readonly ? ' *(readonly)*' : ''}` },
            { value: prop.description },
          ],
        };
      }

      return null;
    },
  });
}

function registerSignatureHelp(monaco: typeof Monaco): void {
  monaco.languages.registerSignatureHelpProvider(LANGUAGE_ID, {
    signatureHelpTriggerCharacters: ['(', ','],
    provideSignatureHelp: (model, position) => {
      const text = textBeforeCursor(model, position);
      const match = text.match(/(\w+)\s*\([^)]*$/);
      if (!match) return null;

      const func = FUNCTIONS_MAP.get(match[1].toLowerCase());
      if (!func) return null;

      const argumentsText = text.substring(text.lastIndexOf('(') + 1);
      return {
        value: {
          signatures: [
            {
              label: func.signature,
              documentation: func.description,
              parameters: func.parameters.map((p) => ({
                label: p.name,
                documentation: `${p.type}${p.optional ? ' (optional)' : ''} - ${p.description}`,
              })),
            },
          ],
          activeSignature: 0,
          activeParameter: (argumentsText.match(/,/g) ?? []).length,
        },
        dispose: () => {},
      };
    },
  });
}

let providersRegistered = false;

/** Safe to call repeatedly: Monaco providers accumulate, so a second registration would duplicate suggestions. */
export function registerGS2Providers(monaco: typeof Monaco): void {
  if (providersRegistered) return;
  providersRegistered = true;
  registerCompletions(monaco);
  registerHover(monaco);
  registerSignatureHelp(monaco);
}
