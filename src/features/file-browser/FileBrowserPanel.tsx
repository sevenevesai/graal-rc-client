import { ConfirmDialog } from '../../components/ConfirmDialog';
import { FileListPane } from './FileListPane';
import { FileTabBar } from './FileTabBar';
import { FolderSidebar } from './FolderSidebar';
import { ImageViewer } from './ImageViewer';
import { parentFolder } from './paths';
import type { FileBrowserSavedState } from './saved-state';
import { TextFileEditor } from './TextFileEditor';
import { UploadProgressToast } from './UploadProgressToast';
import { useFileBrowser, type FileBrowser } from './use-file-browser';

export { resetPreviewCache } from './preview-cache';
export type { FileBrowserSavedState } from './saved-state';

interface FileBrowserPanelProps {
  /** Server folder to open, for links from elsewhere in the app. */
  initialPath?: string;
  /** File in `initialPath` to scroll to and highlight. */
  targetFile?: string;
  /** `targetFile` was highlighted, or is not in the folder. */
  onNavigationComplete?: () => void;
  savedState?: FileBrowserSavedState;
  onStateChange?: (state: FileBrowserSavedState) => void;
  /** Where downloads go. Without one, each download asks. */
  downloadFolder?: string;
  onOpenInLevelEditor?: (filePath: string) => void;
}

export function FileBrowserPanel(props: FileBrowserPanelProps) {
  const browser = useFileBrowser(props);
  const { tabs, error } = browser;

  return (
    <div
      data-panel="file-browser"
      className="flex-1 flex flex-col overflow-hidden bg-background-light dark:bg-background-dark"
    >
      <PanelHeader browser={browser} />
      <FileTabBar tabs={tabs} />
      {error && <ErrorBanner message={error} onDismiss={browser.dismissError} />}

      <div className="flex-1 overflow-hidden flex">
        {browser.ready ? (
          <PanelContent browser={browser} onOpenInLevelEditor={props.onOpenInLevelEditor} />
        ) : (
          <LoadingScreen />
        )}
      </div>

      {browser.transfers.progress && <UploadProgressToast progress={browser.transfers.progress} />}

      <ConfirmDialog
        isOpen={tabs.closeRequest !== null}
        title="Unsaved Changes"
        message={`Close "${tabs.closeRequest?.name}" without saving?`}
        confirmText="Close"
        danger
        onConfirm={tabs.confirmClose}
        onCancel={tabs.cancelClose}
      />
    </div>
  );
}

function PanelContent({
  browser,
  onOpenInLevelEditor,
}: {
  browser: FileBrowser;
  onOpenInLevelEditor?: (filePath: string) => void;
}) {
  const { tabs, downloads } = browser;
  const { active } = tabs;

  if (active) {
    const download = () => void downloads.download([active.path]);
    return active.type === 'image' ? (
      <ImageViewer key={active.path} tab={active} onDownload={download} />
    ) : (
      <TextFileEditor key={active.path} tab={active} tabs={tabs} onDownload={download} />
    );
  }

  return (
    <>
      <FolderSidebar
        context={browser.context}
        server={browser.server}
        local={browser.local}
        sidebar={browser.sidebar}
        drag={browser.drag}
        onOpenServerFolder={browser.openServerFolder}
        onOpenLocalFolder={(folder) => void browser.openLocalFolder(folder)}
        onChooseLocalRoot={() => void browser.chooseLocalRoot()}
      />
      <FileListPane browser={browser} onOpenInLevelEditor={onOpenInLevelEditor} />
    </>
  );
}

function PanelHeader({ browser }: { browser: FileBrowser }) {
  const { open, listing } = browser.server;
  const { folder, loading } = listing;
  const buttonStyle =
    'p-2 rounded-lg hover:bg-hover-light dark:hover:bg-hover-dark text-theme-muted disabled:opacity-50 disabled:cursor-not-allowed transition-colors';

  return (
    <div className="px-4 py-3 border-b border-theme-border flex items-center gap-4 bg-surface-light dark:bg-surface-dark">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-purple-100 dark:bg-purple-900/50 flex items-center justify-center border border-purple-200 dark:border-purple-700/50">
          <span className="material-icons-round text-purple-600 dark:text-purple-400">
            inventory_2
          </span>
        </div>
        <div>
          <h2 className="font-semibold text-theme-text">File Browser</h2>
          <p className="text-xs text-gray-500 dark:text-slate-500 font-mono">/{folder}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 ml-auto">
        <button
          onClick={() => void open(parentFolder(folder))}
          disabled={!folder}
          className={buttonStyle}
          title="Go up"
        >
          <span className="material-icons-round">arrow_upward</span>
        </button>
        <button
          onClick={() => void open(folder)}
          disabled={loading}
          className={buttonStyle}
          title="Refresh"
        >
          <span className={`material-icons-round ${loading ? 'animate-spin' : ''}`}>refresh</span>
        </button>
      </div>
    </div>
  );
}

function ErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div className="mx-4 mt-3 px-4 py-3 bg-danger/10 border border-danger/30 rounded-lg flex items-center gap-3 text-danger">
      <span className="material-icons-round">error</span>
      <span className="text-sm">{message}</span>
      <button onClick={onDismiss} className="ml-auto" title="Dismiss">
        <span className="material-icons-round text-sm">close</span>
      </button>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="flex-1 flex items-center justify-center text-center">
      <div>
        <span className="material-icons-round text-4xl text-gray-300 dark:text-slate-600 animate-spin">
          sync
        </span>
        <p className="mt-2 text-sm text-gray-500 dark:text-slate-500">Loading file browser...</p>
      </div>
    </div>
  );
}
