import type { DiffEditorProps, EditorProps } from '@monaco-editor/react';
import { lazy, Suspense } from 'react';

// Monaco is several megabytes, so it loads with the first editor instead of at startup.
const LazyEditor = lazy(async () => ({ default: (await import('./monaco')).Editor }));
const LazyDiffEditor = lazy(async () => ({ default: (await import('./monaco')).DiffEditor }));

/** Monaco editor. Use this instead of `@monaco-editor/react`, which loads Monaco from a CDN. */
export function CodeEditor(props: EditorProps) {
  return (
    <Suspense fallback={props.loading ?? null}>
      <LazyEditor {...props} />
    </Suspense>
  );
}

/** Monaco diff editor. */
export function CodeDiffEditor(props: DiffEditorProps) {
  return (
    <Suspense fallback={props.loading ?? null}>
      <LazyDiffEditor {...props} />
    </Suspense>
  );
}
