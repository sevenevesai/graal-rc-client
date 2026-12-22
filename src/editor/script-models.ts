/**
 * Script models outlive their editor (`keepCurrentModel`) so undo history survives switching
 * tabs or tools, both of which unmount the editor panel. The tab owner must call
 * `releaseScriptModels` when tabs close: a reopened script must not inherit the old model
 * and its undo stack.
 */
import type * as Monaco from 'monaco-editor';
import type { ScriptKind } from '../../shared/scripts';

const SCRIPT_MODEL_SCHEME = 'gs2script';
let scriptModelsMonaco: typeof Monaco | null = null;

/** Record the Monaco instance the script editors use (call from `beforeMount`). */
export function trackScriptModels(monaco: typeof Monaco): void {
  scriptModelsMonaco = monaco;
}

export function scriptModelPath(type: ScriptKind, name: string): string {
  return `${SCRIPT_MODEL_SCHEME}://${type}/${encodeURIComponent(name)}`;
}

/** Dispose the kept models of scripts that are no longer open. */
export function releaseScriptModels(open: ReadonlyArray<{ type: ScriptKind; name: string }>): void {
  const monaco = scriptModelsMonaco;
  if (!monaco) return;
  const keep = new Set(
    open.map((s) => monaco.Uri.parse(scriptModelPath(s.type, s.name)).toString()),
  );
  for (const model of monaco.editor.getModels()) {
    if (model.uri.scheme === SCRIPT_MODEL_SCHEME && !keep.has(model.uri.toString()))
      model.dispose();
  }
}
