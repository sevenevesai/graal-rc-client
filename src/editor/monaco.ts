import { DiffEditor, Editor, loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import CssWorker from 'monaco-editor/language/css/css.worker.js?worker';
import HtmlWorker from 'monaco-editor/language/html/html.worker.js?worker';
import JsonWorker from 'monaco-editor/language/json/json.worker.js?worker';
import TsWorker from 'monaco-editor/language/typescript/ts.worker.js?worker';

const LANGUAGE_WORKERS: Readonly<Record<string, new () => Worker>> = {
  css: CssWorker,
  html: HtmlWorker,
  javascript: TsWorker,
  json: JsonWorker,
  typescript: TsWorker,
};

self.MonacoEnvironment = {
  getWorker: (_moduleId, language) => new (LANGUAGE_WORKERS[language] ?? EditorWorker)(),
};

// Without this the loader fetches Monaco from a public CDN.
loader.config({ monaco });

export { DiffEditor, Editor };
