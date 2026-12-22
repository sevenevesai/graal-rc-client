import type { ToolId } from '../../app/tools';

export interface TutorialStep {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  /** Selector of the element to highlight. Without one, the step is shown in the middle. */
  readonly target?: string;
  /** Preferred side of the target; another side is used when there is no room. */
  readonly placement?: TooltipSide;
  /** Space between the target and its highlight. */
  readonly spotlightPaddingPx?: number;
  /** Runs when the step appears, to bring its target on screen. */
  readonly action?:
    | { readonly type: 'navigateTool'; readonly tool: ToolId }
    | { readonly type: 'click'; readonly selector: string };
  /** Opening this tool completes the step, as an alternative to the Next button. */
  readonly advanceOnTool?: ToolId;
}

export type TooltipSide = 'top' | 'bottom' | 'left' | 'right';

export interface Tutorial {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly icon: string;
  readonly steps: readonly TutorialStep[];
}

/** Targets are `data-tutorial` attributes, so restyling a panel does not break a tutorial. */
export const TUTORIALS: readonly Tutorial[] = [
  {
    id: 'understanding-snapshots',
    title: 'Understanding Snapshots',
    description:
      'Learn how automatic snapshots protect your server configuration by backing up every read and edit.',
    icon: 'backup',
    steps: [
      {
        id: 'welcome',
        title: 'Understanding Snapshots',
        description:
          'Snapshots automatically back up your critical server configuration - Server Options, Server Flags, Folder Config, and Player Properties - every time you open or save them. If you ever make a bad edit, you can restore any previous version in seconds.',
      },
      {
        id: 'open-settings',
        title: 'Open Settings',
        description: "Let's start by looking at the snapshot configuration in Settings.",
        target: '[data-tutorial="header-settings-button"]',
        placement: 'bottom',
        action: { type: 'click', selector: '[data-tutorial="header-settings-button"]' },
      },
      {
        id: 'snapshots-tab',
        title: 'Go to Snapshots Tab',
        description: 'Click the Snapshots tab to see the auto-backup controls.',
        target: '[data-tutorial="settings-tab-snapshots"]',
        placement: 'right',
        action: { type: 'click', selector: '[data-tutorial="settings-tab-snapshots"]' },
      },
      {
        id: 'snapshot-toggles',
        title: 'Per-Area Toggles',
        description:
          'Each area can be toggled independently. When enabled, a snapshot is captured the first time you open the panel (the "Original" baseline) and again before every save (building a "History"). All are enabled by default - you only need to touch these if you want to opt out.',
        target: '[data-tutorial="snapshots-toggles"]',
        placement: 'bottom',
        spotlightPaddingPx: 12,
      },
      {
        id: 'open-folder-button',
        title: 'Backups Folder',
        description:
          'This button opens the backups folder on disk. Snapshots are stored as plain .txt and .json files organized by server and area - you can browse, copy, or archive them anytime outside the app.',
        target: '[data-tutorial="snapshots-open-folder"]',
        placement: 'top',
      },
      {
        id: 'close-settings',
        title: 'Close Settings',
        description: "Let's close Settings and see snapshots in action on a real panel.",
        action: { type: 'click', selector: '[data-tutorial="settings-close-button"]' },
      },
      {
        id: 'navigate-server-options',
        title: 'See It in Action',
        description:
          "Now let's see how snapshots look when editing. We'll open Server Options - the same buttons exist on Server Flags, Folder Config, and Player Properties.",
        target: '[data-tutorial="tool-server-options"]',
        placement: 'right',
        action: { type: 'navigateTool', tool: 'server-options' },
        advanceOnTool: 'server-options',
      },
      {
        id: 'restore-button',
        title: 'Restore from History',
        description:
          "This clock icon opens the Snapshot Restore dialog. It shows every version ever captured - Original (first read), and History (before each save). You'll see a side-by-side diff editor where you can cherry-pick individual lines from any past version.",
        target: '[data-tutorial="server-options-restore"]',
        placement: 'bottom',
        spotlightPaddingPx: 6,
      },
      {
        id: 'folder-button',
        title: 'Open Area Folder',
        description:
          'This button opens the backup folder specifically for Server Options. Each area has its own subfolder with original/, latest-read, and history/ files you can inspect or archive.',
        target: '[data-tutorial="server-options-folder"]',
        placement: 'bottom',
        spotlightPaddingPx: 6,
      },
      {
        id: 'complete',
        title: "You're Protected!",
        description:
          'Snapshots work silently in the background - no action needed. If anything goes wrong, click the clock icon on any panel to browse history and restore. The diff editor lets you selectively merge old values without overwriting your entire config.',
      },
    ],
  },
  {
    id: 'server-sync-setup',
    title: 'Setting up Server Sync',
    description:
      'Sync scripts to a local workspace so you can use VS Code, Cursor, or AI tools like Claude Code.',
    icon: 'sync',
    steps: [
      {
        id: 'welcome',
        title: 'Welcome to Server Sync',
        description:
          "This tutorial walks you through syncing your server's scripts to a local folder. Once set up, you can edit scripts in any editor and changes sync automatically — both ways.",
      },
      {
        id: 'click-sync-tool',
        title: 'Open Server Sync',
        description: 'Click the Server Sync button in the sidebar to open the sync panel.',
        target: '[data-tutorial="tool-sync"]',
        placement: 'left',
        advanceOnTool: 'sync',
      },
      {
        id: 'scripts-section',
        title: 'Scripts Sync',
        description:
          "This is the Scripts section. It syncs your weapons, classes, and NPCs as local .gs2 files. Let's set up a workspace folder first.",
        target: '[data-tutorial="sync-scripts-section"]',
        placement: 'bottom',
        action: { type: 'navigateTool', tool: 'sync' },
      },
      {
        id: 'choose-workspace',
        title: 'Choose a Workspace',
        description:
          'Click "Browse" to pick a local folder for your scripts. This can be any folder — a new empty one, or an existing project. All your scripts will be organized into weapons/, classes/, and npcs/ subfolders.',
        target: '[data-tutorial="sync-browse-workspace"]',
        placement: 'bottom',
        action: { type: 'navigateTool', tool: 'sync' },
      },
      {
        id: 'enable-sync',
        title: 'Enable Sync',
        description:
          "Once you've chosen a workspace, click the enable/setup button to start the initial download. All your server scripts will be saved locally. After that, any edits you make locally will auto-upload to the server.",
        target: '[data-tutorial="sync-scripts-enable"]',
        placement: 'bottom',
        action: { type: 'navigateTool', tool: 'sync' },
      },
      {
        id: 'open-settings',
        title: 'Open Settings',
        description: "Now let's configure your editor and AI tools. We'll open Settings for you.",
        target: '[data-tutorial="header-settings-button"]',
        placement: 'bottom',
        action: { type: 'click', selector: '[data-tutorial="header-settings-button"]' },
      },
      {
        id: 'settings-general-tab',
        title: 'General Settings',
        description: 'This is the General tab — where you configure your external editor.',
        target: '[data-tutorial="settings-tab-general"]',
        placement: 'bottom',
        action: { type: 'click', selector: '[data-tutorial="settings-tab-general"]' },
      },
      {
        id: 'external-editor',
        title: 'Set Your External Editor',
        description:
          'Choose your preferred code editor here — VS Code, Cursor, Zed, or any other editor. Once set, a code icon will appear in the Sync panel that opens your synced workspace directly in that editor with one click.',
        target: '[data-tutorial="settings-external-editor"]',
        placement: 'bottom',
        spotlightPaddingPx: 12,
      },
      {
        id: 'settings-integrations-tab',
        title: 'Integrations Tab',
        description:
          "Now let's look at AI tool integrations. We'll switch to the Integrations tab for you.",
        target: '[data-tutorial="settings-tab-integrations"]',
        placement: 'bottom',
        action: { type: 'click', selector: '[data-tutorial="settings-tab-integrations"]' },
      },
      {
        id: 'mcp-integration',
        title: 'AI Tool Integration',
        description:
          'Here you can one-click configure Claude Code, Gemini CLI, or Codex CLI. These AI tools connect to your RC via MCP — they can read scripts, send chat commands, and help you code. Just click "Set Up" next to any tool to configure it, then run the tool from your synced workspace.',
        target: '[data-tutorial="settings-tab-integrations"]',
        placement: 'bottom',
        spotlightPaddingPx: 40,
      },
      {
        id: 'complete',
        title: "You're All Set!",
        description:
          'Your scripts sync bi-directionally: local edits upload to the server, and server changes download on poll. Close Settings, then look for the code icon in the Sync panel to open your workspace in your editor. Happy scripting!',
      },
    ],
  },
  {
    id: 'automation-hooks',
    title: 'Automation & Event Hooks',
    description:
      'Run shell commands automatically when server events occur — log players, send Discord alerts, play sounds, and more.',
    icon: 'terminal',
    steps: [
      {
        id: 'welcome',
        title: 'Automation & Event Hooks',
        description:
          "Automation lets you run shell commands whenever something happens on your server — a player joins, a script is saved, a sync completes, and more. It's like setting up tripwires that do your bidding.",
      },
      {
        id: 'navigate-automation',
        title: 'Open Automation',
        description: 'Click the Automation button in the sidebar to get started.',
        target: '[data-tutorial="tool-automation"]',
        placement: 'right',
        action: { type: 'navigateTool', tool: 'automation' },
        advanceOnTool: 'automation',
      },
      {
        id: 'hooks-section',
        title: 'Event Hooks',
        description:
          'This is where your configured hooks live. Each hook binds a shell command to a server event. When the event fires, the command runs automatically with your sync workspace as the working directory.',
        target: '[data-tutorial="automation-hooks"]',
        placement: 'bottom',
        action: { type: 'navigateTool', tool: 'automation' },
      },
      {
        id: 'examples-library',
        title: 'Examples Library',
        description:
          'Don\'t know where to start? The Examples Library has ready-to-use recipes — player loggers, Discord alerts, sound notifications, and more. Click "Use This" on any example to add it to your hooks instantly.',
        target: '[data-tutorial="automation-examples"]',
        placement: 'top',
        spotlightPaddingPx: 4,
      },
      {
        id: 'try-example',
        title: 'Try Adding One',
        description:
          'Expand the Examples Library and try adding an example — like "Player Join Logger" to log connections, or "PM Sound Alert" to hear when you get a message. Examples that need customization (like Discord webhooks) will open in edit mode so you can paste your URL.',
        target: '[data-tutorial="automation-examples"]',
        placement: 'top',
      },
      {
        id: 'env-vars',
        title: 'Environment Variables',
        description:
          'Every hook receives environment variables about the event. For example, onPlayerJoined provides GRAAL_PLAYER_NICKNAME and GRAAL_PLAYER_ACCOUNT. You can reference these in your commands to include dynamic data. The full list is shown below the add form.',
        target: '[data-tutorial="automation-hooks"]',
        placement: 'bottom',
      },
      {
        id: 'save-reminder',
        title: "Don't Forget to Save",
        description:
          'After adding or editing hooks, click "Save Changes" in the top-right corner. Hooks are stored in your sync workspace under .graal-sync/automation-config.json — they persist across sessions and can be version-controlled with Git.',
      },
      {
        id: 'complete',
        title: "You're Automated!",
        description:
          "Your hooks will fire automatically whenever the matching events occur. Check back anytime to add more — the Examples Library is always there. If a hook fails, you'll see a red error banner with details. Advanced users can click the JSON editor icon to edit the raw config directly.",
      },
    ],
  },
  {
    id: 'git-version-control',
    title: 'Git Version Control',
    description:
      'Track every change to your server scripts with Git — rollback mistakes, collaborate with your team, and push to GitHub.',
    icon: 'commit',
    steps: [
      {
        id: 'welcome',
        title: 'Git Version Control',
        description:
          'Git tracks every change to your synced scripts so you can see what changed, when, and roll back mistakes instantly. You can also push to GitHub or GitLab to back up your work and collaborate with other developers.',
      },
      {
        id: 'navigate-sync',
        title: 'Open Server Sync',
        description: "Git Integration lives inside the Server Sync panel. Let's open it.",
        target: '[data-tutorial="tool-sync"]',
        placement: 'right',
        action: { type: 'navigateTool', tool: 'sync' },
        advanceOnTool: 'sync',
      },
      {
        id: 'git-card',
        title: 'Git Integration',
        description:
          "Scroll down to the Git Integration card. Click the header to expand it if it's collapsed. This is where all git operations live — initializing, committing, pushing, and configuring automation.",
        target: '[data-tutorial="git-section"]',
        placement: 'top',
        action: { type: 'navigateTool', tool: 'sync' },
        spotlightPaddingPx: 4,
      },
      {
        id: 'git-init',
        title: 'Initialize or View Repository',
        description:
          'If you see an "Initialize Git Repository" button, click it to create a new git repo in your sync workspace. It will make an initial commit of all your current scripts. If git is already set up, you\'ll see your branch name and repo status instead — skip ahead.',
        target: '[data-tutorial="git-init-button"]',
        placement: 'bottom',
      },
      {
        id: 'repo-info',
        title: 'Repository Status',
        description:
          "Once initialized, this bar shows your current branch, remote URL (if configured), uncommitted changes count, and ahead/behind status. It's a quick health check for your repo at a glance.",
        target: '[data-tutorial="git-repo-info"]',
        placement: 'bottom',
      },
      {
        id: 'add-remote',
        title: 'Connect a Remote',
        description:
          'To back up your scripts to GitHub, GitLab, or any git host, add a remote. If you see "No remote — click to add", click it and paste your repository URL. If a remote is already configured, you\'ll see it displayed with an edit button on hover.',
        target: '[data-tutorial="git-add-remote"]',
        placement: 'bottom',
      },
      {
        id: 'git-actions',
        title: 'Manual Actions',
        description:
          'These buttons let you manually Commit (stage all changes and commit), Pull (fetch and merge from remote), and Push (upload commits to remote). Use these for one-off operations — or let automation handle it for you.',
        target: '[data-tutorial="git-actions"]',
        placement: 'bottom',
      },
      {
        id: 'enable-toggle',
        title: 'Enable Git Automation',
        description:
          'Toggle this on to let git operations happen automatically. When enabled, you\'ll see options for auto-commit after sync downloads, auto-push after commits, and auto-pull before uploads. This is the "set it and forget it" mode.',
        target: '[data-tutorial="git-enable-toggle"]',
        placement: 'bottom',
      },
      {
        id: 'auto-options',
        title: 'Automation Options',
        description:
          'Auto-commit on download: commits after syncing scripts from the server. Auto-push after commit: pushes to your remote after each commit. Auto-pull before upload: pulls latest changes before syncing to the server. You can also customize the commit message template with tokens like {server} and {timestamp}.',
        target: '[data-tutorial="git-auto-options"]',
        placement: 'bottom',
        spotlightPaddingPx: 12,
      },
      {
        id: 'complete',
        title: 'Version Control Active!',
        description:
          'Your scripts are now tracked by git. Every sync from the server creates a commit you can roll back to. If you connected a remote, your scripts are backed up off-machine. Check the branch and status indicators anytime to see where things stand.',
      },
    ],
  },
];
