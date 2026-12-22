import type * as Monaco from 'monaco-editor';

import { registerGS2Providers } from './gs2-intellisense';
import { defineGS2Theme, registerGS2Language } from './gs2-language';

/** Registers the GS2 language, theme and providers; call from the editor's `beforeMount`. */
export function initializeGS2Editor(monaco: typeof Monaco): void {
  registerGS2Language(monaco);
  defineGS2Theme(monaco);
  registerGS2Providers(monaco);
}
