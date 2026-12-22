import { useCallback, useEffect, useRef, useState } from 'react';

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  );
}

/**
 * Filter-as-you-type for the file list. While `active`, Ctrl+F or typing with the list focused
 * opens the filter box.
 */
export function useFileFilter(active: boolean) {
  const [query, setQuery] = useState('');
  const [visible, setVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  /** The region whose focus counts as "in the file list". */
  const areaRef = useRef<HTMLDivElement>(null);

  const clear = useCallback(() => {
    setQuery('');
    setVisible(false);
  }, []);

  const close = useCallback(() => {
    clear();
    areaRef.current?.focus();
  }, [clear]);

  const hideIfEmpty = () => {
    if (!query) setVisible(false);
  };

  const clearAndFocus = () => {
    setQuery('');
    inputRef.current?.focus();
  };

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        setVisible(true);
        requestAnimationFrame(() => {
          inputRef.current?.focus();
          inputRef.current?.select();
        });
        return;
      }

      if (isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
      const isPrintable = event.key.length === 1;
      if (!isPrintable) return;
      // A focused button elsewhere in the panel keeps its own keys, such as Space.
      const focused = document.activeElement;
      if (focused && focused !== document.body && !areaRef.current?.contains(focused)) return;

      event.preventDefault();
      setVisible(true);
      setQuery((prev) => prev + event.key);
      requestAnimationFrame(() => inputRef.current?.focus());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active]);

  return { query, visible, setQuery, clear, close, hideIfEmpty, clearAndFocus, inputRef, areaRef };
}

export type FileFilter = ReturnType<typeof useFileFilter>;
