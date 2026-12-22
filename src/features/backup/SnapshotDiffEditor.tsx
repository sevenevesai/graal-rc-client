import type { DiffOnMount } from '@monaco-editor/react';
import { CodeDiffEditor } from '../../editor/CodeEditor';
import { useEffect, useState } from 'react';
import { useStableCallback } from '../../lib/use-stable-callback';
import { useIsDarkMode } from '../../lib/use-dark-mode';

interface SnapshotDiffEditorProps {
  current: string;
  /** The snapshot's text with the user's edits. */
  edited: string;
  language: string;
  onEdit: (text: string) => void;
}

/**
 * The current text beside an editable snapshot. It stays mounted while snapshots and fields are
 * switched: remounting makes Monaco's diff worker fail on a disposed model.
 */
export function SnapshotDiffEditor({ current, edited, language, onEdit }: SnapshotDiffEditorProps) {
  const isDark = useIsDarkMode();
  const isLaidOut = useIsLaidOut();
  const reportEdit = useStableCallback(onEdit);
  if (!isLaidOut) return null;

  const listenForEdits: DiffOnMount = (editor) => {
    const snapshotEditor = editor.getModifiedEditor();
    snapshotEditor.onDidChangeModelContent(() => reportEdit(snapshotEditor.getValue()));
  };

  return (
    <CodeDiffEditor
      height="100%"
      theme={isDark ? 'vs-dark' : 'vs'}
      original={current}
      modified={edited}
      language={language}
      // Disposing the models on unmount races the diff worker in the same way.
      keepCurrentOriginalModel
      keepCurrentModifiedModel
      onMount={listenForEdits}
      options={{
        readOnly: false,
        originalEditable: false,
        renderSideBySide: true,
        fontSize: 13,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        wordWrap: 'on',
        renderWhitespace: 'boundary',
      }}
    />
  );
}

/**
 * True two frames after mounting: one for the portal to commit, one for the flex layout to get
 * its width. Monaco measures its container once, and a width near zero wraps every character onto
 * its own line.
 */
function useIsLaidOut(): boolean {
  const [isLaidOut, setIsLaidOut] = useState(false);
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setIsLaidOut(true));
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return isLaidOut;
}
