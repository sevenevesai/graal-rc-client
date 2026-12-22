import { useSyncExternalStore } from 'react';

function subscribeToRootClass(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

function isDark(): boolean {
  return document.documentElement.classList.contains('dark');
}

/** Monaco takes a theme name instead of reading CSS, so editors follow the app's `dark` class. */
export function useIsDarkMode(): boolean {
  return useSyncExternalStore(subscribeToRootClass, isDark);
}
