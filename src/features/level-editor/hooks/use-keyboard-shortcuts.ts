import { useEffect } from 'react';
import { useStableCallback } from '../../../lib/use-stable-callback';
import type { Tool } from './use-tile-editing';

interface ShortcutActions {
  save: () => void;
  undo: () => void;
  redo: () => void;
  setTool: (tool: Tool) => void;
  flipBrush: (axis: 'horizontal' | 'vertical') => void;
  /** Undefined while no entity is selected. */
  removeSelected?: () => void;
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
}

/** The action for a key press, or undefined when the key means nothing to the editor. */
function findAction(event: KeyboardEvent, actions: ShortcutActions): (() => void) | undefined {
  const key = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey) {
    if (key === 's') return actions.save;
    if (key === 'y' || (key === 'z' && event.shiftKey)) return actions.redo;
    return key === 'z' ? actions.undo : undefined;
  }
  if (isTyping(event.target)) return undefined;
  switch (key) {
    case 'b':
      return () => actions.setTool('paint');
    case 'g':
      return () => actions.setTool('fill');
    case 'e':
      return () => actions.setTool('erase');
    case 'f':
      return () => actions.flipBrush(event.shiftKey ? 'vertical' : 'horizontal');
    case 'delete':
    case 'backspace':
      return actions.removeSelected;
    default:
      return undefined;
  }
}

export function useKeyboardShortcuts(actions: ShortcutActions): void {
  const onKeyDown = useStableCallback((event: KeyboardEvent) => {
    const action = findAction(event, actions);
    if (!action) return;
    event.preventDefault();
    action();
  });

  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onKeyDown]);
}
