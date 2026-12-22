import type { PopupScript, ScriptKind } from '../../shared/scripts';
import { openScriptPopup } from '../app/popup-window';
import { focusMainWindow, sendToMainWindow, windows } from '../app/windows';
import { defineHandlers } from './define-handlers';

export const popupHandlers = defineHandlers({
  'create-popup-window': (request: { type: ScriptKind; name: string; x?: number; y?: number }) => ({
    success: true,
    popupId: openScriptPopup(request),
  }),

  'dock-popup-to-main': (script: PopupScript) => {
    sendToMainWindow('popup-dock-back', script);
    // destroy() skips the unsaved-changes prompt: the edits just moved to the main window.
    windows.popups.get(script.popupId)?.destroy();
    windows.popups.delete(script.popupId);
    focusMainWindow();
    return { success: true };
  },
});
