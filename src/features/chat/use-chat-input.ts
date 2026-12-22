import { useState } from 'react';
import { useStableCallback } from '../../lib/use-stable-callback';
import { addEntry, EMPTY_HISTORY, recall, stopRecalling } from './input-history';

/** The chat line being written. Kept outside the chat view, so it survives a visit to other tools. */
export function useChatInput() {
  const [text, setText] = useState('');
  const [history, setHistory] = useState(EMPTY_HISTORY);

  return {
    text,
    type: useStableCallback((next: string) => {
      setText(next);
      setHistory(stopRecalling);
    }),
    /** Show an older (1) or newer (-1) sent line. */
    recall: useStableCallback((direction: 1 | -1) => {
      const recalled = recall(history, direction, text);
      if (!recalled) return;
      setHistory(recalled.history);
      setText(recalled.text);
    }),
    /** Empty the input for the next line and return what it held. */
    take: useStableCallback((): string => {
      setHistory((prev) => addEntry(prev, text.trim()));
      setText('');
      return text;
    }),
    /** Put back a line that could not be sent, unless the user is already writing another. */
    restore: useStableCallback((line: string) => setText((current) => current || line)),
  };
}

export type ChatInputState = ReturnType<typeof useChatInput>;
