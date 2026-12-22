import type { HookEventName } from '../../../shared/automation';

export interface HookExample {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly event: HookEventName;
  readonly icon: string;
  readonly command: ShellCommand;
  /** Something to change before the command works. */
  readonly note?: string;
}

interface ShellCommand {
  readonly windows: string;
  readonly unix: string;
}

interface ExampleCategory {
  readonly label: string;
  readonly icon: string;
  readonly examples: readonly HookExample[];
}

/** Builds a command per shell from text that names variables as `{GRAAL_...}`. */
function forEachShell(text: string, build: { windows: Builder; unix: Builder }): ShellCommand {
  return {
    windows: build.windows(text.replace(/\{(\w+)\}/g, '%$1%')),
    unix: build.unix(text.replace(/\{(\w+)\}/g, '$$$1')),
  };
}
type Builder = (text: string) => string;

const appendToLog = (file: string, text: string) =>
  forEachShell(text, {
    windows: (line) => `echo [%date% %time%] ${line} >> ${file}`,
    unix: (line) => `echo "[$(date '+%Y-%m-%d %H:%M:%S')] ${line}" >> ${file}`,
  });

const postToDiscord = (text: string) => {
  const post = (message: string) =>
    `curl -s -H "Content-Type: application/json" -d "{\\"content\\":\\"${message}\\"}" YOUR_DISCORD_WEBHOOK_URL`;
  return forEachShell(text, { windows: post, unix: post });
};

/** Tones are pairs of hertz and milliseconds. Unix terminals only have the one bell sound. */
const playSound = (tones: ReadonlyArray<readonly [number, number]>, bells = 1): ShellCommand => ({
  windows: `powershell -Command "${tones.map(([hz, ms]) => `[Console]::Beep(${hz},${ms})`).join(';')}"`,
  unix: `printf '${'\\a'.repeat(bells)}'`,
});

const WEBHOOK_NOTE =
  'Replace YOUR_DISCORD_WEBHOOK_URL — find it in Discord → Server Settings → Integrations → Webhooks';

export const EXAMPLE_CATEGORIES: readonly ExampleCategory[] = [
  {
    label: 'Logging',
    icon: 'description',
    examples: [
      {
        id: 'player-join-log',
        title: 'Player Join Logger',
        description: 'Log player connections with timestamps to a file',
        event: 'onPlayerJoined',
        icon: 'person_add',
        command: appendToLog(
          'player-activity.log',
          '{GRAAL_PLAYER_NICKNAME} ({GRAAL_PLAYER_ACCOUNT}) joined',
        ),
      },
      {
        id: 'chat-archive',
        title: 'Chat Archive',
        description: 'Save all RC chat messages to a log file',
        event: 'onChatReceived',
        icon: 'chat',
        command: forEachShell('[{GRAAL_CHAT_CHANNEL}] {GRAAL_CHAT_MESSAGE}', {
          windows: (line) => `echo [%time%] ${line} >> chat-log.txt`,
          unix: (line) => `echo "[$(date '+%H:%M:%S')] ${line}" >> chat-log.txt`,
        }),
      },
      {
        id: 'pm-archive',
        title: 'PM Archive',
        description: 'Archive private messages for record-keeping',
        event: 'onPrivateMessage',
        icon: 'mail',
        command: appendToLog('pm-archive.log', 'From {GRAAL_PM_NICKNAME}: {GRAAL_PM_MESSAGE}'),
      },
      {
        id: 'script-change-log',
        title: 'Script Change Log',
        description: 'Track when scripts are saved and what type',
        event: 'onScriptSaved',
        icon: 'code',
        command: appendToLog('script-changes.log', '{GRAAL_SCRIPT_TYPE}: {GRAAL_SCRIPT_NAME}'),
      },
      {
        id: 'session-log',
        title: 'Session Log',
        description: 'Log when you connect to a server with account and timestamps',
        event: 'onConnected',
        icon: 'login',
        command: appendToLog('session-log.txt', 'Connected to {GRAAL_SERVER} as {GRAAL_ACCOUNT}'),
      },
      {
        id: 'sync-activity-log',
        title: 'Sync Activity Log',
        description: 'Log every change that sync uploads, with timestamps',
        event: 'onSyncPushComplete',
        icon: 'cloud_upload',
        command: appendToLog('sync-activity.log', 'PUSH {GRAAL_SYNC_TYPE}: {GRAAL_SYNC_PATH}'),
      },
    ],
  },
  {
    label: 'Notifications',
    icon: 'notifications',
    examples: [
      {
        id: 'sound-alert-pm',
        title: 'PM Sound Alert',
        description: 'Play a notification sound when you receive a PM',
        event: 'onPrivateMessage',
        icon: 'notifications_active',
        command: playSound([
          [600, 150],
          [800, 200],
        ]),
      },
      {
        id: 'sound-alert-player',
        title: 'Player Join Sound',
        description: 'Play a sound when a player connects to your server',
        event: 'onPlayerJoined',
        icon: 'person_add',
        command: playSound([
          [500, 100],
          [700, 100],
          [900, 150],
        ]),
      },
      {
        id: 'sound-alert-disconnect',
        title: 'Disconnect Sound',
        description: 'Play an alert sound when you get disconnected from the server',
        event: 'onDisconnected',
        icon: 'logout',
        command: playSound(
          [
            [900, 200],
            [600, 200],
            [400, 300],
          ],
          3,
        ),
      },
    ],
  },
  {
    label: 'Discord',
    icon: 'forum',
    examples: [
      {
        id: 'discord-player-alert',
        title: 'Player Joined',
        description: 'Post to Discord when a player joins your server',
        event: 'onPlayerJoined',
        icon: 'campaign',
        command: postToDiscord('**{GRAAL_PLAYER_NICKNAME}** joined the server'),
        note: WEBHOOK_NOTE,
      },
      {
        id: 'discord-chat-relay',
        title: 'Chat Relay',
        description: 'Forward RC chat messages to a Discord channel',
        event: 'onChatReceived',
        icon: 'forum',
        command: postToDiscord('[{GRAAL_CHAT_CHANNEL}] {GRAAL_CHAT_MESSAGE}'),
        note: WEBHOOK_NOTE,
      },
      {
        id: 'discord-script-alert',
        title: 'Script Edit Alert',
        description: 'Notify Discord when a script is saved on the server',
        event: 'onScriptSaved',
        icon: 'code',
        command: postToDiscord('Script saved: **{GRAAL_SCRIPT_NAME}** ({GRAAL_SCRIPT_TYPE})'),
        note: WEBHOOK_NOTE,
      },
      {
        id: 'discord-sync-push',
        title: 'Sync Push Alert',
        description: 'Post to Discord when a script is pushed via sync',
        event: 'onSyncPushComplete',
        icon: 'cloud_upload',
        command: postToDiscord(
          'Sync pushed: **{GRAAL_SCRIPT_NAME}** ({GRAAL_SCRIPT_TYPE}) — {GRAAL_SYNC_PATH}',
        ),
        note: 'Replace YOUR_DISCORD_WEBHOOK_URL — script vars only available for script uploads, not file uploads',
      },
      {
        id: 'discord-player-left',
        title: 'Player Left',
        description: 'Post to Discord when a player leaves your server',
        event: 'onPlayerLeft',
        icon: 'person_remove',
        command: postToDiscord(
          '**{GRAAL_PLAYER_NICKNAME}** left the server (was on {GRAAL_PLAYER_LEVEL})',
        ),
        note: WEBHOOK_NOTE,
      },
      {
        id: 'discord-backup-done',
        title: 'Backup Complete',
        description: 'Post backup stats to Discord when a backup finishes',
        event: 'onBackupComplete',
        icon: 'inventory_2',
        command: postToDiscord(
          'Backup complete: {GRAAL_BACKUP_FILES} files ({GRAAL_BACKUP_SIZE} bytes)',
        ),
        note: WEBHOOK_NOTE,
      },
    ],
  },
];
